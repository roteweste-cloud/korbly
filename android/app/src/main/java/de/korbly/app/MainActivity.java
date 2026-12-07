package de.korbly.app;

import android.content.res.Configuration;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        KorblyUpdaterPlugin.handleStartupRollbackIfNeeded(this);
        registerPlugin(KorblyUpdaterPlugin.class);
        registerPlugin(SystemBarsPlugin.class);
        super.onCreate(savedInstanceState);
        applyInitialSystemBarStyle();
    }

    @Override
    public void onResume() {
        super.onResume();
        applyInitialSystemBarStyle();
    }

    private void applyInitialSystemBarStyle() {
        Boolean explicit = SystemBarsPlugin.getLastExplicitDark();
        if (explicit != null) {
            SystemBarsPlugin.applyStyle(this, explicit);
            return;
        }
        int nightFlags = getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        boolean isSystemDark = nightFlags == Configuration.UI_MODE_NIGHT_YES;
        SystemBarsPlugin.applyStyle(this, isSystemDark);
    }
}
