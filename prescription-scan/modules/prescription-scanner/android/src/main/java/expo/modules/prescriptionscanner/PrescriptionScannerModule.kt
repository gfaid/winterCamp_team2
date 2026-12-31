package expo.modules.prescriptionscanner

import android.content.Context
import android.net.Uri
import com.google.android.gms.common.moduleinstall.ModuleInstall
import com.google.mlkit.common.MlKitException
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.documentscanner.GmsDocumentScanner
import com.google.mlkit.vision.documentscanner.GmsDocumentScannerOptions
import com.google.mlkit.vision.documentscanner.GmsDocumentScanning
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

/** ML Kit 문서 스캐너와 한글 글자 인식. 의료 정보라 사진과 읽은 글자는 로그에 남기지 않는다. */
class PrescriptionScannerModule : Module() {
  private val scanContract = ScanDocumentContract()
  private lateinit var scanLauncher: AppContextActivityResultLauncher<String, ScanResult>

  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("PrescriptionScanner")

    // 읽는 중에 앱이 꺼졌으면 사진이 남아 있을 수 있어 시작할 때 비운다.
    OnCreate { File(context.cacheDir, SCAN_DIRECTORY).deleteRecursively() }

    RegisterActivityContracts { scanLauncher = registerForActivityResult(scanContract) }

    AsyncFunction("scanDocument") Coroutine { -> scanDocument() }

    AsyncFunction("recognizeText") Coroutine { uri: String -> recognizeText(uri) }

    AsyncFunction("deleteScan") { uri: String -> deleteScan(uri) }
  }

  private suspend fun scanDocument(): Map<String, String>? {
    val activity = appContext.throwingActivity
    val scanner =
      try {
        GmsDocumentScanning.getClient(SCANNER_OPTIONS)
      } catch (e: Exception) {
        throw unavailable("S1", e)
      }

    val result =
      try {
        scanContract.intentSender = scanner.getStartScanIntent(activity).await()
        withContext(Dispatchers.Main) { scanLauncher.launch("") }
      } catch (e: CancellationException) {
        throw e
      } catch (e: MlKitException) {
        throw if (e.errorCode == MlKitException.UNSUPPORTED) unsupported(e)
        else unavailable("S2-${e.errorCode}", e)
      } catch (e: Exception) {
        throw unavailable("S3", e)
      }

    return when (result) {
      is ScanResult.Scanned -> mapOf("uri" to result.uri)
      ScanResult.Failed -> throw unavailable("S4")
      // 스캐너를 내려받지 못해 닫힌 것도 취소로 오므로 따로 확인한다.
      ScanResult.Cancelled -> if (isReady(scanner)) null else throw unavailable("S5")
    }
  }

  /** 확인하지 못하면 사용자가 닫은 것으로 본다. */
  private suspend fun isReady(scanner: GmsDocumentScanner): Boolean =
    try {
      ModuleInstall.getClient(context).areModulesAvailable(scanner).await().areModulesAvailable()
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      true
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
            val box = line.boundingBox ?: return@mapNotNull null
            mapOf(
              "text" to line.text,
              // 신뢰도를 알려 주지 못하면 0이 온다.
              "confidence" to line.confidence.takeIf { it > 0f }?.toDouble(),
              "box" to
                mapOf(
                  "x" to box.left,
                  "y" to box.top,
                  "width" to box.width(),
                  "height" to box.height(),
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

  private fun unsupported(cause: Throwable) =
    CodedException("SCANNER_UNSUPPORTED", "Document scanner is not supported", cause)

  /** step은 어디서 막혔는지 화면에 보여 줄 번호다. */
  private fun unavailable(step: String, cause: Throwable? = null) =
    CodedException("SCANNER_UNAVAILABLE", "[$step]", cause)

  private companion object {
    /** 스캐너가 결과 사진을 두는 캐시 폴더 (문서 스캐너 16.0.0에서 확인) */
    const val SCAN_DIRECTORY = "mlkit_docscan_ui_client"

    val SCANNER_OPTIONS: GmsDocumentScannerOptions =
      GmsDocumentScannerOptions.Builder()
        .setScannerMode(GmsDocumentScannerOptions.SCANNER_MODE_FULL)
        .setPageLimit(1)
        .setResultFormats(GmsDocumentScannerOptions.RESULT_FORMAT_JPEG)
        .setGalleryImportAllowed(true)
        .build()
  }
}
