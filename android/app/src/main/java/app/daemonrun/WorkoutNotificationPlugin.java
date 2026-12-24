package app.daemonrun;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.service.notification.StatusBarNotification;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 紀錄中的常駐通知：顯示運動方式、時間（系統自己跑的計時器）與距離，並提供暫停／繼續按鈕。
 *
 * 常駐通知是背景定位 plugin 的前景服務發的，內容固定。這裡用同一個通知 ID 重發來更新內容：
 * Android 會沿用前景服務的標記，所以使用者滑不掉，紀錄結束、服務停止時也會一起消失。
 * 前景服務沒在顯示通知時（還沒開始或已經結束）不發，避免留下一則孤兒通知。
 * JS 端：src/features/record/native/workoutNotification.ts
 */
@CapacitorPlugin(name = "WorkoutNotification")
public class WorkoutNotificationPlugin extends Plugin {

    // 與 @capacitor-community/background-geolocation 的 BackgroundGeolocationService 相同：
    // NOTIFICATION_ID 與通知類別 ID（服務類別的套件名稱）。升級 plugin 時要確認沒有改
    private static final int NOTIFICATION_ID = 28351;
    private static final String CHANNEL_ID = "com.equimaps.capacitor_background_geolocation";

    private static final String ACTION = "app.daemonrun.WORKOUT_NOTIFICATION_ACTION";
    private static final String EXTRA_ACTION = "action";

    private BroadcastReceiver receiver;

    @Override
    public void load() {
        receiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                String action = intent.getStringExtra(EXTRA_ACTION);
                if (action == null) return;
                JSObject data = new JSObject();
                data.put("action", action);
                // 不保留給之後才註冊的 listener：下一次紀錄不該收到上一次按的暫停
                notifyListeners("action", data, false);
            }
        };
        ContextCompat.registerReceiver(getContext(), receiver, new IntentFilter(ACTION), ContextCompat.RECEIVER_NOT_EXPORTED);
    }

    @Override
    protected void handleOnDestroy() {
        if (receiver != null) {
            getContext().unregisterReceiver(receiver);
            receiver = null;
        }
        super.handleOnDestroy();
    }

    @PluginMethod
    public void update(PluginCall call) {
        NotificationManager manager = manager();
        if (manager == null || !isShowing(manager)) {
            call.resolve(shown(false));
            return;
        }
        boolean isPaused = Boolean.TRUE.equals(call.getBoolean("isPaused", false));
        // 不用 call.getLong：它只接受 Long，JS 傳來的數字在 int 範圍內時會解析成 Integer，拿到的是預設值
        long elapsedMs = Math.max(0L, call.getData().optLong("elapsedMs", 0L));
        String actionLabel = call.getString("actionLabel");

        Notification.Builder builder = new Notification.Builder(getContext(), CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_workout)
            .setColor(ContextCompat.getColor(getContext(), R.color.notification_accent))
            .setContentTitle(call.getString("title", ""))
            .setContentText(call.getString("text", ""))
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setCategory(Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? Notification.CATEGORY_WORKOUT : Notification.CATEGORY_PROGRESS)
            // 時間與距離不算隱私，鎖定畫面直接顯示
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setContentIntent(openAppIntent());
        if (isPaused) {
            builder.setShowWhen(false).setUsesChronometer(false);
        } else {
            // 計時器從 when 開始往上數，系統每秒自己更新，App 在背景不必一直發通知
            builder.setWhen(System.currentTimeMillis() - elapsedMs).setShowWhen(true).setUsesChronometer(true);
        }
        if (actionLabel != null && !actionLabel.isEmpty()) {
            String action = isPaused ? "resume" : "pause";
            int icon = isPaused ? R.drawable.ic_notification_resume : R.drawable.ic_notification_pause;
            builder.addAction(
                new Notification.Action.Builder(Icon.createWithResource(getContext(), icon), actionLabel, actionIntent(action)).build()
            );
        }
        manager.notify(NOTIFICATION_ID, builder.build());
        call.resolve(shown(true));
    }

    // 紀錄結束後保險再清一次（前景服務的通知清不掉，所以服務還在時不影響）
    @PluginMethod
    public void clear(PluginCall call) {
        NotificationManager manager = manager();
        if (manager != null && isShowing(manager) && !isForegroundServiceNotification(manager)) {
            manager.cancel(NOTIFICATION_ID);
        }
        call.resolve();
    }

    private NotificationManager manager() {
        return (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
    }

    private static StatusBarNotification find(NotificationManager manager) {
        for (StatusBarNotification notification : manager.getActiveNotifications()) {
            if (notification.getId() == NOTIFICATION_ID) return notification;
        }
        return null;
    }

    private static boolean isShowing(NotificationManager manager) {
        return find(manager) != null;
    }

    private static boolean isForegroundServiceNotification(NotificationManager manager) {
        StatusBarNotification notification = find(manager);
        return notification != null && (notification.getNotification().flags & Notification.FLAG_FOREGROUND_SERVICE) != 0;
    }

    private static JSObject shown(boolean isShown) {
        JSObject result = new JSObject();
        result.put("isShown", isShown);
        return result;
    }

    private PendingIntent openAppIntent() {
        Intent intent = getContext().getPackageManager().getLaunchIntentForPackage(getContext().getPackageName());
        if (intent == null) intent = new Intent(getContext(), MainActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        return PendingIntent.getActivity(getContext(), 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private PendingIntent actionIntent(String action) {
        Intent intent = new Intent(ACTION).setPackage(getContext().getPackageName()).putExtra(EXTRA_ACTION, action);
        // 暫停與繼續用不同的 requestCode，各自是一個 PendingIntent
        int requestCode = action.equals("pause") ? 1 : 2;
        return PendingIntent.getBroadcast(getContext(), requestCode, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
