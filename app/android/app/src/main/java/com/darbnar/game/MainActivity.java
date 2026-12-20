package com.darbnar.game;

import android.Manifest;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import androidx.activity.EdgeToEdge;
import androidx.annotation.NonNull;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }

    // التطبيق بالعرض دايمًا. القفل وقت الماتش بيثبّت على الناحية اللي اللاعب ماسك بيها،
    // عشان الشاشة ماتتقلبش لما يوجّه الموبايل للسما أو الأرض. والفك بيرجّع الناحيتين، مش الطول.
    @Override
    public void setRequestedOrientation(int orientation) {
        if (orientation == ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE) orientation = ActivityInfo.SCREEN_ORIENTATION_LOCKED;
        if (orientation == ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED) orientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE;
        super.setRequestedOrientation(orientation);
    }

    // ملء شاشة طول الوقت. لو اتسحبت من الحرف بالغلط بتظهر شفافة وتختفي لوحدها.
    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (!hasFocus) return;
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        bars.hide(WindowInsetsCompat.Type.systemBars());
    }

    // أندرويد بعد رفضين مابيسألش تاني، فبنقول للاعب يفتح الكاميرا منين بدل ما اللعبة تفضل واقفة.
    @Override
    public void onRequestPermissionsResult(int code, @NonNull String[] permissions, @NonNull int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        for (int i = 0; i < results.length; i++) {
            if (!Manifest.permission.CAMERA.equals(permissions[i])) continue;
            if (results[i] == PackageManager.PERMISSION_GRANTED || shouldShowRequestPermissionRationale(Manifest.permission.CAMERA)) continue;
            new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                .setTitle(R.string.camera_blocked_title)
                .setMessage(R.string.camera_blocked_text)
                .setPositiveButton(R.string.open_settings, (d, w) ->
                    startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null)))
                )
                .setNegativeButton(R.string.not_now, null)
                .show();
        }
    }
}
