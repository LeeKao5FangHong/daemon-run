package app.daemonrun;

import android.Manifest;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * 開始 GPS 紀錄前的準備：查詢定位與通知權限、詢問通知權限、電池最佳化狀態、開啟 App 設定頁。
 * 定位權限的詢問交給背景定位 plugin（addWatcher 的 requestPermissions），這裡只查詢。
 * JS 端：src/features/record/native/recordingSetup.ts
 */
@CapacitorPlugin(
    name = "RecordingSetup",
    permissions = {
        @Permission(
            strings = { Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION },
            alias = "location"
        ),
        @Permission(strings = { Manifest.permission.POST_NOTIFICATIONS }, alias = "notifications")
    }
)
public class RecordingSetupPlugin extends Plugin {

    private static final String LOCATION = "location";
    private static final String NOTIFICATIONS = "notifications";

    // 只允許「大概位置」時 location 不是 granted：紀錄路線需要精確位置
    @Override
    @PluginMethod
    public void checkPermissions(PluginCall call) {
        JSObject result = new JSObject();
        result.put(LOCATION, getPermissionState(LOCATION).toString());
        result.put(NOTIFICATIONS, notificationState());
        call.resolve(result);
    }

    // 常駐通知（紀錄中的時間與距離）要通知權限才看得到；沒有權限時照常紀錄，只是看不到通知
    @PluginMethod
    public void requestNotificationPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || getPermissionState(NOTIFICATIONS) == PermissionState.GRANTED) {
            resolveNotificationState(call);
            return;
        }
        requestPermissionForAlias(NOTIFICATIONS, call, "notificationPermissionCallback");
    }

    @PermissionCallback
    private void notificationPermissionCallback(PluginCall call) {
        resolveNotificationState(call);
    }

    private void resolveNotificationState(PluginCall call) {
        JSObject result = new JSObject();
        result.put(NOTIFICATIONS, notificationState());
        call.resolve(result);
    }

    // Android 13 以前沒有通知權限，改看使用者有沒有在系統設定關掉這個 App 的通知
    private String notificationState() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            return NotificationManagerCompat.from(getContext()).areNotificationsEnabled() ? "granted" : "denied";
        }
        return getPermissionState(NOTIFICATIONS).toString();
    }

    // 電池用量設為「最佳化」時，部分廠牌（小米、OPPO、三星等）會在鎖螢幕後關掉背景定位
    @PluginMethod
    public void getBatteryOptimization(PluginCall call) {
        PowerManager power = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
        boolean isUnrestricted = power != null && power.isIgnoringBatteryOptimizations(getContext().getPackageName());
        JSObject result = new JSObject();
        result.put("isRestricted", !isUnrestricted);
        call.resolve(result);
    }

    // 開 App 資訊頁（權限、通知、電池用量都在這裡）。不申請 REQUEST_IGNORE_BATTERY_OPTIMIZATIONS：
    // Google Play 限制這個權限的用途，運動紀錄不在允許清單內
    @PluginMethod
    public void openAppSettings(PluginCall call) {
        Intent intent = new Intent(
            Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.fromParts("package", getContext().getPackageName(), null)
        );
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(intent);
            call.resolve();
        } catch (ActivityNotFoundException error) {
            call.reject("App settings unavailable", "UNAVAILABLE", error);
        }
    }
}
