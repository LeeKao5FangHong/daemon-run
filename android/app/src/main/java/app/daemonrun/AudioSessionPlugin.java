package app.daemonrun;

import android.content.Context;
import android.media.AudioManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 其他 App 是否正在播放音樂或 Podcast（FR-SND-03：不中斷使用者自己的音樂）。
 * 系統只回報「有沒有媒體在播放」，自己的 Web Audio 也算在內，JS 端先暫停自己的聲音再問。
 * JS 端：src/lib/otherAudio.ts
 */
@CapacitorPlugin(name = "AudioSession")
public class AudioSessionPlugin extends Plugin {

    @PluginMethod
    public void isOtherAudioPlaying(PluginCall call) {
        AudioManager audio = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        JSObject result = new JSObject();
        result.put("value", audio != null && audio.isMusicActive());
        call.resolve(result);
    }
}
