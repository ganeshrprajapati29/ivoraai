package com.ivoraai.ivora_ai

import android.content.Context
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

// Live calls run WebRTC inside a WebView. Android then plays the tutor through the quiet earpiece (like a phone
// call), so the learner hears nothing. "ivora/audio" → speaker(true) sends the tutor to the loudspeaker
// (or to earphones / Bluetooth when connected) and keeps the voice-call mode for echo cancelling.
class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "ivora/audio").setMethodCallHandler { call, result ->
            try {
                when (call.method) {
                    "speaker" -> { setSpeaker(call.arguments == true); result.success(true) }
                    else -> result.notImplemented()
                }
            } catch (e: Exception) {
                result.error("audio", e.message, null)
            }
        }
    }

    private fun headsetConnected(am: AudioManager): Boolean {
        val outs = am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)
        return outs.any {
            it.type == AudioDeviceInfo.TYPE_WIRED_HEADSET || it.type == AudioDeviceInfo.TYPE_WIRED_HEADPHONES ||
                it.type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO || it.type == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP ||
                it.type == AudioDeviceInfo.TYPE_USB_HEADSET || (Build.VERSION.SDK_INT >= 31 && it.type == AudioDeviceInfo.TYPE_BLE_HEADSET)
        }
    }

    @Suppress("DEPRECATION")
    private fun setSpeaker(on: Boolean) {
        val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
        volumeControlStream = if (on) AudioManager.STREAM_VOICE_CALL else AudioManager.USE_DEFAULT_STREAM_TYPE
        if (!on) {
            if (Build.VERSION.SDK_INT >= 31) am.clearCommunicationDevice() else am.isSpeakerphoneOn = false
            am.mode = AudioManager.MODE_NORMAL
            return
        }
        am.mode = AudioManager.MODE_IN_COMMUNICATION
        val headset = headsetConnected(am)
        if (Build.VERSION.SDK_INT >= 31) {
            val devices = am.availableCommunicationDevices
            val target = if (headset) {
                devices.firstOrNull { it.type != AudioDeviceInfo.TYPE_BUILTIN_SPEAKER && it.type != AudioDeviceInfo.TYPE_BUILTIN_EARPIECE }
            } else {
                devices.firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER }
            }
            if (target != null) am.setCommunicationDevice(target)
        } else {
            am.isSpeakerphoneOn = !headset
        }
        // Make sure the tutor is loud enough to hear
        val max = am.getStreamMaxVolume(AudioManager.STREAM_VOICE_CALL)
        val cur = am.getStreamVolume(AudioManager.STREAM_VOICE_CALL)
        if (cur < max * 0.6) am.setStreamVolume(AudioManager.STREAM_VOICE_CALL, (max * 0.8).toInt(), 0)
    }
}
