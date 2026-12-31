package expo.modules.prescriptionscanner

import android.app.Activity
import android.content.Context
import android.content.Intent
import expo.modules.kotlin.activityresult.AppContextActivityResultContract

internal sealed interface CaptureResult {
  data class Captured(val uri: String) : CaptureResult

  data object Denied : CaptureResult

  /** step은 어디서 막혔는지 화면에 보여 줄 번호다. */
  data class Failed(val step: String) : CaptureResult

  data object Cancelled : CaptureResult
}

internal class CaptureContract : AppContextActivityResultContract<String, CaptureResult> {
  override fun createIntent(context: Context, input: String) =
    Intent(context, CaptureActivity::class.java)

  override fun parseResult(input: String, resultCode: Int, intent: Intent?): CaptureResult =
    when (resultCode) {
      Activity.RESULT_OK ->
        intent?.data?.let { CaptureResult.Captured(it.toString()) } ?: CaptureResult.Failed("C2")
      CaptureActivity.RESULT_DENIED -> CaptureResult.Denied
      CaptureActivity.RESULT_FAILED ->
        CaptureResult.Failed(intent?.getStringExtra(CaptureActivity.EXTRA_STEP) ?: "C0")
      else -> CaptureResult.Cancelled
    }
}
