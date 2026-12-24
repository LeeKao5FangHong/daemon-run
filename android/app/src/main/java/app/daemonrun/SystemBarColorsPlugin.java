package app.daemonrun;

import android.content.res.Configuration;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.ColorFilter;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.drawable.Drawable;
import android.view.View;
import android.view.Window;
import androidx.annotation.NonNull;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 狀態列與手勢列的底色。WebView 不延伸到系統列下方（index.html 沒有 viewport-fit=cover，
 * 畫面與網頁版相同），系統列下方露出的是 decor view 的背景：上半部畫狀態列的顏色、下半部畫手勢列的顏色。
 * 狀態列與手勢列的圖示顏色分開設定（計時頁的天空依時段換色，狀態列可能是深色、手勢列是淺色）。
 * JS 端：src/lib/systemBars.ts（跟著 src/lib/theme.ts 的白天、夜間背景，計時頁另外蓋過狀態列）
 */
@CapacitorPlugin(name = "SystemBarColors")
public class SystemBarColorsPlugin extends Plugin {

    @PluginMethod
    public void set(PluginCall call) {
        int top;
        int bottom;
        try {
            top = Color.parseColor(call.getString("top", "#FFFFFF"));
            bottom = Color.parseColor(call.getString("bottom", "#FFFFFF"));
        } catch (IllegalArgumentException error) {
            call.reject("Invalid color", "INVALID_COLOR", error);
            return;
        }
        boolean isTopDark = Boolean.TRUE.equals(call.getBoolean("isTopDark", false));
        boolean isBottomDark = Boolean.TRUE.equals(call.getBoolean("isBottomDark", false));
        getActivity()
            .runOnUiThread(() -> {
                applied = new Applied(top, bottom, isTopDark, isBottomDark);
                apply();
                call.resolve();
            });
    }

    // Capacitor 內建的 SystemBars 在設定改變（旋轉、深色模式）時會用 post 把底色改回主題預設，
    // 這裡多等一輪再套回來
    @Override
    protected void handleOnConfigurationChanged(Configuration newConfig) {
        super.handleOnConfigurationChanged(newConfig);
        View decor = getActivity().getWindow().getDecorView();
        decor.post(() -> decor.post(this::apply));
    }

    private void apply() {
        if (applied == null) return;
        Window window = getActivity().getWindow();
        View decor = window.getDecorView();
        decor.setBackground(new SplitColorDrawable(applied.top, applied.bottom));
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, decor);
        controller.setAppearanceLightStatusBars(!applied.isTopDark);
        controller.setAppearanceLightNavigationBars(!applied.isBottomDark);
    }

    private Applied applied;

    private static final class Applied {

        final int top;
        final int bottom;
        final boolean isTopDark;
        final boolean isBottomDark;

        Applied(int top, int bottom, boolean isTopDark, boolean isBottomDark) {
            this.top = top;
            this.bottom = bottom;
            this.isTopDark = isTopDark;
            this.isBottomDark = isBottomDark;
        }
    }

    private static final class SplitColorDrawable extends Drawable {

        private final Paint topPaint = new Paint();
        private final Paint bottomPaint = new Paint();

        SplitColorDrawable(int top, int bottom) {
            topPaint.setColor(top);
            bottomPaint.setColor(bottom);
        }

        @Override
        public void draw(@NonNull Canvas canvas) {
            Rect bounds = getBounds();
            int middle = bounds.centerY();
            canvas.drawRect(bounds.left, bounds.top, bounds.right, middle, topPaint);
            canvas.drawRect(bounds.left, middle, bounds.right, bounds.bottom, bottomPaint);
        }

        @Override
        public void setAlpha(int alpha) {}

        @Override
        public void setColorFilter(ColorFilter colorFilter) {}

        @Override
        public int getOpacity() {
            return PixelFormat.OPAQUE;
        }
    }
}
