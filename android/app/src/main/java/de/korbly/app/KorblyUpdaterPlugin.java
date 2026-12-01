package de.korbly.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.plugin.WebView;
import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

@CapacitorPlugin(name = "KorblyUpdater")
public class KorblyUpdaterPlugin extends Plugin {

    private static final String PREFS_NAME = "KorblyUpdaterPrefs";
    private static final String KEY_ACTIVE_OTA_VERSION = "active_ota_version";
    private static final String KEY_PENDING_OTA_VERSION = "pending_ota_version";
    private static final String KEY_OTA_BOOT_ATTEMPTS = "ota_boot_attempts";
    private static final String KEY_PENDING_APK_PATH = "pending_apk_path";
    private static final int MAX_REDIRECTS = 6;

    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    /**
     * Wird direkt vor super.onCreate in MainActivity aufgerufen.
     * Falls ein neu eingespieltes OTA-Web-Bundle beim Start wiederholt abstürzt,
     * wird automatisch auf das eingebaute APK-Bundle zurückgerollt.
     */
    public static void handleStartupRollbackIfNeeded(Context ctx) {
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String pendingOta = prefs.getString(KEY_PENDING_OTA_VERSION, "");
        if (pendingOta == null || pendingOta.isEmpty()) {
            return;
        }
        int attempts = prefs.getInt(KEY_OTA_BOOT_ATTEMPTS, 0) + 1;
        if (attempts >= 2) {
            // Rollback: WebView wieder auf Standard-Assets zurücksetzen
            SharedPreferences webPrefs = ctx.getSharedPreferences(WebView.WEBVIEW_PREFS_NAME, Activity.MODE_PRIVATE);
            webPrefs.edit().putString(WebView.CAP_SERVER_PATH, "").apply();
            prefs.edit()
                .remove(KEY_PENDING_OTA_VERSION)
                .remove(KEY_ACTIVE_OTA_VERSION)
                .putInt(KEY_OTA_BOOT_ATTEMPTS, 0)
                .apply();
        } else {
            prefs.edit().putInt(KEY_OTA_BOOT_ATTEMPTS, attempts).apply();
        }
    }

    @PluginMethod
    public void getAppVersion(PluginCall call) {
        try {
            Context ctx = getContext();
            PackageInfo pInfo = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
            String versionName = pInfo.versionName != null ? pInfo.versionName : "2.0.0";
            long versionCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? pInfo.getLongVersionCode()
                : pInfo.versionCode;

            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String activeOta = prefs.getString(KEY_ACTIVE_OTA_VERSION, "");
            String pendingOta = prefs.getString(KEY_PENDING_OTA_VERSION, "");
            String effectiveOta = (pendingOta != null && !pendingOta.isEmpty())
                ? pendingOta
                : (activeOta != null ? activeOta : "");

            String effectiveVersion = !effectiveOta.isEmpty() ? effectiveOta : versionName;

            boolean canInstall = Build.VERSION.SDK_INT < Build.VERSION_CODES.O
                || ctx.getPackageManager().canRequestPackageInstalls();

            JSObject ret = new JSObject();
            ret.put("versionName", versionName);
            ret.put("versionCode", versionCode);
            ret.put("activeOtaVersion", effectiveOta);
            ret.put("effectiveVersion", effectiveVersion);
            ret.put("canRequestPackageInstalls", canInstall);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Fehler beim Auslesen der App-Version: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void fetchManifest(PluginCall call) {
        String url = call.getString("url", "");
        String fallbackApiUrl = call.getString("fallbackApiUrl", "");
        if (url == null || url.isEmpty()) {
            call.reject("Keine Manifest-URL angegeben");
            return;
        }

        executor.execute(() -> {
            try {
                String body = fetchStringWithRedirects(url, false);
                JSObject ret = new JSObject();
                ret.put("source", "manifest");
                ret.put("body", body);
                call.resolve(ret);
            } catch (Exception primaryErr) {
                if (fallbackApiUrl == null || fallbackApiUrl.isEmpty()) {
                    call.reject("Update-Prüfung fehlgeschlagen: " + primaryErr.getMessage(), primaryErr);
                    return;
                }
                try {
                    String apiBody = fetchStringWithRedirects(fallbackApiUrl, true);
                    JSObject ret = new JSObject();
                    ret.put("source", "github_api");
                    ret.put("body", apiBody);
                    call.resolve(ret);
                } catch (Exception fallbackErr) {
                    call.reject("GitHub-Release nicht erreichbar: " + fallbackErr.getMessage(), fallbackErr);
                }
            }
        });
    }

    @PluginMethod
    public void downloadAndApplyWebBundle(PluginCall call) {
        String url = call.getString("url", "");
        String sha256 = call.getString("sha256", "");
        String version = call.getString("version", "");
        if (url == null || url.isEmpty() || version == null || version.isEmpty()) {
            call.reject("URL und Version sind erforderlich");
            return;
        }

        executor.execute(() -> {
            try {
                Context ctx = getContext();
                File updatesDir = new File(ctx.getCacheDir(), "updates");
                if (!updatesDir.exists()) updatesDir.mkdirs();

                File zipFile = new File(updatesDir, "web-bundle.zip");
                downloadFileWithProgress(url, zipFile, "web");

                if (sha256 != null && !sha256.trim().isEmpty()) {
                    String actual = computeSha256(zipFile);
                    if (!actual.equalsIgnoreCase(sha256.trim())) {
                        zipFile.delete();
                        call.reject("SHA-256-Prüfung für Web-Bundle fehlgeschlagen");
                        return;
                    }
                }

                String safeVersion = version.replaceAll("[^a-zA-Z0-9._-]", "_");
                File otaRoot = new File(ctx.getFilesDir(), "korbly-ota");
                File destDir = new File(otaRoot, safeVersion);
                deleteRecursively(destDir);
                if (!destDir.mkdirs() && !destDir.isDirectory()) {
                    call.reject("Zielordner für Update konnte nicht erstellt werden");
                    return;
                }

                unzipSafely(zipFile, destDir);
                zipFile.delete();

                File indexFile = new File(destDir, "index.html");
                if (!indexFile.isFile()) {
                    deleteRecursively(destDir);
                    call.reject("Entpacktes Web-Bundle enthält keine index.html");
                    return;
                }

                // Vorherige OTA-Versionen aufräumen
                if (otaRoot.isDirectory()) {
                    File[] children = otaRoot.listFiles();
                    if (children != null) {
                        for (File child : children) {
                            if (!child.getName().equals(safeVersion)) {
                                deleteRecursively(child);
                            }
                        }
                    }
                }

                SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                prefs.edit()
                    .putString(KEY_PENDING_OTA_VERSION, version)
                    .putInt(KEY_OTA_BOOT_ATTEMPTS, 0)
                    .apply();

                SharedPreferences webPrefs = ctx.getSharedPreferences(WebView.WEBVIEW_PREFS_NAME, Activity.MODE_PRIVATE);
                webPrefs.edit().putString(WebView.CAP_SERVER_PATH, destDir.getAbsolutePath()).apply();

                JSObject ret = new JSObject();
                ret.put("applied", true);
                ret.put("version", version);
                call.resolve(ret);

                Activity activity = getActivity();
                if (activity != null && getBridge() != null) {
                    activity.runOnUiThread(() -> getBridge().setServerBasePath(destDir.getAbsolutePath()));
                }
            } catch (Exception e) {
                call.reject("OTA-Update fehlgeschlagen: " + e.getMessage(), e);
            }
        });
    }

    @PluginMethod
    public void confirmBundleReady(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String pending = prefs.getString(KEY_PENDING_OTA_VERSION, "");
        if (pending != null && !pending.isEmpty()) {
            prefs.edit()
                .putString(KEY_ACTIVE_OTA_VERSION, pending)
                .remove(KEY_PENDING_OTA_VERSION)
                .putInt(KEY_OTA_BOOT_ATTEMPTS, 0)
                .apply();
        }
        JSObject ret = new JSObject();
        ret.put("confirmed", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void downloadAndInstallApk(PluginCall call) {
        String url = call.getString("url", "");
        String sha256 = call.getString("sha256", "");
        String fileName = call.getString("fileName", "Korbly-update.apk");
        if (url == null || url.isEmpty()) {
            call.reject("Keine APK-URL angegeben");
            return;
        }

        String safeFileName = (fileName != null ? fileName : "Korbly-update.apk")
            .replaceAll("[^a-zA-Z0-9._-]", "_");
        if (!safeFileName.toLowerCase(Locale.ROOT).endsWith(".apk")) {
            safeFileName = safeFileName + ".apk";
        }
        final String finalFileName = safeFileName;

        executor.execute(() -> {
            try {
                Context ctx = getContext();
                File updatesDir = new File(ctx.getCacheDir(), "updates");
                if (!updatesDir.exists()) updatesDir.mkdirs();

                // Alte heruntergeladene APKs entfernen
                File[] oldFiles = updatesDir.listFiles();
                if (oldFiles != null) {
                    for (File f : oldFiles) {
                        if (f.getName().endsWith(".apk")) {
                            f.delete();
                        }
                    }
                }

                File apkFile = new File(updatesDir, finalFileName);
                downloadFileWithProgress(url, apkFile, "apk");

                if (sha256 != null && !sha256.trim().isEmpty()) {
                    String actual = computeSha256(apkFile);
                    if (!actual.equalsIgnoreCase(sha256.trim())) {
                        apkFile.delete();
                        call.reject("APK-Prüfsumme (SHA-256) stimmt nicht überein");
                        return;
                    }
                }

                SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                prefs.edit().putString(KEY_PENDING_APK_PATH, apkFile.getAbsolutePath()).apply();

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                    && !ctx.getPackageManager().canRequestPackageInstalls()) {
                    JSObject ret = new JSObject();
                    ret.put("status", "permission_required");
                    ret.put("filePath", apkFile.getAbsolutePath());
                    call.resolve(ret);
                    return;
                }

                launchApkInstaller(ctx, apkFile);
                JSObject ret = new JSObject();
                ret.put("status", "installer_launched");
                ret.put("filePath", apkFile.getAbsolutePath());
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("APK-Download fehlgeschlagen: " + e.getMessage(), e);
            }
        });
    }

    @PluginMethod
    public void openInstallPermissionSettings(PluginCall call) {
        try {
            Context ctx = getContext();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                Intent intent = new Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + ctx.getPackageName())
                );
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(intent);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("Einstellung konnte nicht geöffnet werden: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void installPendingApk(PluginCall call) {
        try {
            Context ctx = getContext();
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String path = prefs.getString(KEY_PENDING_APK_PATH, "");
            if (path == null || path.isEmpty()) {
                JSObject ret = new JSObject();
                ret.put("status", "no_pending_apk");
                call.resolve(ret);
                return;
            }

            File apkFile = new File(path);
            if (!apkFile.isFile()) {
                prefs.edit().remove(KEY_PENDING_APK_PATH).apply();
                JSObject ret = new JSObject();
                ret.put("status", "no_pending_apk");
                call.resolve(ret);
                return;
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                && !ctx.getPackageManager().canRequestPackageInstalls()) {
                JSObject ret = new JSObject();
                ret.put("status", "permission_required");
                call.resolve(ret);
                return;
            }

            launchApkInstaller(ctx, apkFile);
            JSObject ret = new JSObject();
            ret.put("status", "installer_launched");
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("APK-Installation konnte nicht gestartet werden: " + e.getMessage(), e);
        }
    }

    private void launchApkInstaller(Context ctx, File apkFile) {
        Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", apkFile);
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(uri, "application/vnd.android.package-archive");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        ctx.startActivity(intent);
    }

    private HttpURLConnection openConnectionFollowingRedirects(String startUrl, boolean githubAccept) throws IOException {
        String currentUrl = startUrl;
        for (int i = 0; i < MAX_REDIRECTS; i++) {
            HttpURLConnection conn = (HttpURLConnection) new URL(currentUrl).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(12000);
            conn.setReadTimeout(30000);
            conn.setRequestProperty("User-Agent", "Korbly-Android-Updater/2.0");
            if (githubAccept) {
                conn.setRequestProperty("Accept", "application/vnd.github+json");
            }
            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_PERM
                || code == HttpURLConnection.HTTP_MOVED_TEMP
                || code == HttpURLConnection.HTTP_SEE_OTHER
                || code == 307
                || code == 308) {
                String location = conn.getHeaderField("Location");
                conn.disconnect();
                if (location == null || location.isEmpty()) {
                    throw new IOException("Leerer Redirect-Header");
                }
                currentUrl = new URL(new URL(currentUrl), location).toString();
                continue;
            }
            if (code < 200 || code >= 300) {
                conn.disconnect();
                throw new IOException("HTTP " + code);
            }
            return conn;
        }
        throw new IOException("Zu viele Redirects");
    }

    private String fetchStringWithRedirects(String url, boolean githubAccept) throws IOException {
        HttpURLConnection conn = openConnectionFollowingRedirects(url, githubAccept);
        try (InputStream in = new BufferedInputStream(conn.getInputStream());
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) != -1) {
                out.write(buf, 0, n);
            }
            return out.toString(StandardCharsets.UTF_8.name());
        } finally {
            conn.disconnect();
        }
    }

    private void downloadFileWithProgress(String url, File targetFile, String kind) throws IOException {
        HttpURLConnection conn = openConnectionFollowingRedirects(url, false);
        long totalBytes = conn.getContentLengthLong();
        long downloadedBytes = 0;
        int lastEmittedPercent = -1;

        emitProgress(kind, 0, 0, totalBytes);
        try (InputStream in = new BufferedInputStream(conn.getInputStream());
             FileOutputStream out = new FileOutputStream(targetFile)) {
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) != -1) {
                out.write(buf, 0, n);
                downloadedBytes += n;
                int percent = totalBytes > 0
                    ? (int) Math.min(100, Math.round((downloadedBytes * 100.0) / totalBytes))
                    : -1;
                if (percent != lastEmittedPercent) {
                    lastEmittedPercent = percent;
                    emitProgress(kind, percent, downloadedBytes, totalBytes);
                }
            }
            out.flush();
        } finally {
            conn.disconnect();
        }
        emitProgress(kind, 100, downloadedBytes, totalBytes);
    }

    private void emitProgress(String kind, int percent, long downloadedBytes, long totalBytes) {
        JSObject data = new JSObject();
        data.put("kind", kind);
        data.put("percent", percent);
        data.put("downloadedBytes", downloadedBytes);
        data.put("totalBytes", totalBytes);
        notifyListeners("updateProgress", data);
    }

    private static String computeSha256(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new BufferedInputStream(new FileInputStream(file))) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) != -1) {
                digest.update(buf, 0, n);
            }
        }
        byte[] hash = digest.digest();
        StringBuilder sb = new StringBuilder(hash.length * 2);
        for (byte b : hash) {
            sb.append(String.format("%02x", b));
        }
        return sb.toString();
    }

    private static void unzipSafely(File zipFile, File destDir) throws IOException {
        String canonicalDest = destDir.getCanonicalPath() + File.separator;
        byte[] buffer = new byte[16384];
        try (ZipInputStream zis = new ZipInputStream(new BufferedInputStream(new FileInputStream(zipFile)))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                File outFile = new File(destDir, entry.getName());
                String canonicalOut = outFile.getCanonicalPath();
                if (!canonicalOut.startsWith(canonicalDest)) {
                    throw new IOException("Unsicherer ZIP-Eintrag blockiert: " + entry.getName());
                }
                if (entry.isDirectory()) {
                    if (!outFile.exists()) outFile.mkdirs();
                } else {
                    File parent = outFile.getParentFile();
                    if (parent != null && !parent.exists()) parent.mkdirs();
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        int len;
                        while ((len = zis.read(buffer)) > 0) {
                            fos.write(buffer, 0, len);
                        }
                    }
                }
                zis.closeEntry();
            }
        }
    }

    private static void deleteRecursively(File f) {
        if (f == null || !f.exists()) return;
        if (f.isDirectory()) {
            File[] children = f.listFiles();
            if (children != null) {
                for (File c : children) {
                    deleteRecursively(c);
                }
            }
        }
        f.delete();
    }
}
