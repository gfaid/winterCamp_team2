package expo.modules.prescriptionscanner

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.IntentSender
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts.StartIntentSenderForResult
import com.google.mlkit.vision.documentscanner.GmsDocumentScanningResult
import expo.modules.kotlin.activityresult.AppContextActivityResultContract

internal sealed interface ScanResult {
  data class Scanned(val uri: String) : ScanResult

  data object Failed : ScanResult

  data object Cancelled : ScanResult
}

/** Expo의 입력은 Serializable이어야 해서 IntentSender는 열기 직전에 따로 넣는다. */
internal class ScanDocumentContract : AppContextActivityResultContract<String, ScanResult> {
  var intentSender: IntentSender? = null

  override fun createIntent(context: Context, input: String): Intent {
    val sender = requireNotNull(intentSender)
    intentSender = null
    return StartIntentSenderForResult()
      .createIntent(context, IntentSenderRequest.Builder(sender).build())
  }

  override fun parseResult(input: String, resultCode: Int, intent: Intent?): ScanResult {
    if (resultCode != Activity.RESULT_OK) {
      // 화면을 열지 못했을 때도 취소로 오고 이 값이 들어 있다.
      val failed = intent?.hasExtra(StartIntentSenderForResult.EXTRA_SEND_INTENT_EXCEPTION) == true
      return if (failed) ScanResult.Failed else ScanResult.Cancelled
    }
    val page = GmsDocumentScanningResult.fromActivityResultIntent(intent)?.pages?.firstOrNull()
    return if (page == null) ScanResult.Failed else ScanResult.Scanned(page.imageUri.toString())
  }
}
