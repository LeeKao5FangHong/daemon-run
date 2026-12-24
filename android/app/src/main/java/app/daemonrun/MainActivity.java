package app.daemonrun;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // 這個 App 自己的原生 plugin（不是 npm 套件，cap sync 不會自動加入），要在 super.onCreate 之前登記
        registerPlugin(RecordingSetupPlugin.class);
        registerPlugin(WorkoutNotificationPlugin.class);
        registerPlugin(AudioSessionPlugin.class);
        registerPlugin(SystemBarColorsPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
