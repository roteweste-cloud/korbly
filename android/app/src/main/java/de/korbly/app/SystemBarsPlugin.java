package de.korbly.app;

import android.app.Activity;
import android.graphics.Color;
import android.os.Build;
import android.view.Window;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "SystemBars")
public class SystemBarsPlugin extends Plugin {

    private static Boolean lastExplicitDark = null;

    public static Boolean getLastExplicitDark() {
        return lastExplicitDark;
    }

    public static void applyStyle(Activity activity, boolean isDarkBackground) {
        if (activity == null) return;
        Window window = activity.getWindow();
        if (window == null) return;

        boolean lightBackground = !isDarkBackground;
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(window, window.getDecorView());
        if (controller != null) {
            controller.setAppearanceLightStatusBars(lightBackground);
            controller.setAppearanceLightNavigationBars(lightBackground);
        }

        if (Build.VERSION.SDK_INT < 35) {
            window.setStatusBarColor(
                lightBackground ? Color.parseColor("#FFFFFF") : Color.parseColor("#0F172A")
            );
        }
    }

    @PluginMethod
    public void setStyle(PluginCall call) {
        String style = call.getString("style", "light");
        boolean isDark = "dark".equalsIgnoreCase(style);
        lastExplicitDark = isDark;
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve();
            return;
        }
        activity.runOnUiThread(() -> {
            applyStyle(activity, isDark);
            call.resolve();
        });
    }
}
