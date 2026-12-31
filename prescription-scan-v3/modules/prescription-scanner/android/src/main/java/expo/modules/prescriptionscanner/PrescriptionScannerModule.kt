package expo.modules.prescriptionscanner

import android.content.Context
import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.korean.KoreanTextRecognizerOptions
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext

/** 약봉투와 처방전 촬영 화면과 ML Kit 한글 글자 인식. 의료 정보라 사진과 읽은 글자는 로그에 남기지 않는다. */
class PrescriptionScannerModule : Module() {
  private lateinit var captureLauncher: AppContextActivityResultLauncher<String, CaptureResult>

  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("PrescriptionScanner")

    // 읽는 중에 앱이 꺼졌으면 사진이 남아 있을 수 있어 시작할 때 비운다.
    OnCreate { photoDirectory(context).deleteRecursively() }

    RegisterActivityContracts { captureLauncher = registerForActivityResult(CaptureContract()) }

    AsyncFunction("scanDocument") Coroutine { -> scanDocument() }

    AsyncFunction("recognizeText") Coroutine { uri: String -> recognizeText(uri) }

    AsyncFunction("maskImage") Coroutine
      { uri: String, size: List<Int>, keep: List<Float>, hide: List<List<Float>>, maxEdge: Int ->
        withContext(Dispatchers.Default) {
          try {
            maskImage(uri, size, keep, hide, maxEdge)
          } catch (e: Exception) {
            throw CodedException("MASK_FAILED", "Masking failed", e)
          } catch (e: OutOfMemoryError) {
            throw CodedException("MASK_FAILED", "Not enough memory", e)
          }
        }
      }

    AsyncFunction("deleteScan") { uri: String -> deleteScan(uri) }
  }

  private suspend fun scanDocument(): Map<String, String>? =
    when (val result = withContext(Dispatchers.Main) { captureLauncher.launch("") }) {
      is CaptureResult.Captured -> mapOf("uri" to result.uri)
      is CaptureResult.Failed ->
        throw CodedException("SCANNER_UNAVAILABLE", "[${result.step}]", null)
      CaptureResult.Denied -> throw CodedException("CAMERA_DENIED", "Camera is not allowed", null)
      CaptureResult.Cancelled -> null
    }

  private suspend fun recognizeText(uri: String): Map<String, Any?> =
    try {
      // fromFilePath가 EXIF 회전을 적용하므로 크기와 위치는 바로 선 사진 기준이다.
      val image = withContext(Dispatchers.IO) { InputImage.fromFilePath(context, Uri.parse(uri)) }
      val text =
        TextRecognition.getClient(KoreanTextRecognizerOptions.Builder().build()).use {
          it.process(image).await()
        }
      mapOf(
        "width" to image.width,
        "height" to image.height,
        "lines" to
          text.textBlocks.flatMap { it.lines }.mapNotNull { line ->
            val shape = lineShape(line) ?: return@mapNotNull null
            mapOf(
              "text" to line.text,
              // 신뢰도를 알려 주지 못하면 0이 온다.
              "confidence" to line.confidence.takeIf { it > 0f }?.toDouble(),
              "slope" to shape.slope,
              "box" to
                mapOf(
                  "x" to shape.x,
                  "y" to shape.y,
                  "width" to shape.width,
                  "height" to shape.height,
                ),
            )
          },
      )
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      throw CodedException("RECOGNITION_FAILED", "Text recognition failed", e)
    }

  /** 앱 캐시 안의 파일만 지운다. 갤러리의 원본은 건드리지 않는다. */
  private fun deleteScan(uri: String) {
    val parsed = Uri.parse(uri)
    val path = parsed.path
    if (parsed.scheme != "file" || path == null) return
    val file = File(path).canonicalFile
    if (file.isFile && file.startsWith(context.cacheDir.canonicalFile)) file.delete()
  }
}

/** 촬영한 사진을 잠시 두는 캐시 폴더 */
internal fun photoDirectory(context: Context) = File(context.cacheDir, "prescription_photos")
