package expo.modules.prescriptionscanner

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.os.SystemClock
import android.util.Size
import android.view.HapticFeedbackConstants
import android.view.View
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts.RequestPermission
import androidx.annotation.OptIn
import androidx.camera.core.AspectRatio
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.CameraState
import androidx.camera.core.ExperimentalGetImage
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.core.resolutionselector.AspectRatioStrategy
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.korean.KoreanTextRecognizerOptions
import java.io.File
import java.util.concurrent.Executors

/**
 * 약봉투와 처방전 촬영 화면. 자동은 글자가 잘 보이고 흔들리지 않을 때 스스로 찍고, 수동은 버튼으로 찍는다.
 * 찍히면 확인을 묻지 않고 바로 닫는다. 읽은 글자와 사진은 로그에 남기지 않는다.
 */
internal class CaptureActivity : ComponentActivity() {
  private lateinit var screen: CaptureScreen
  private val analysisThread = Executors.newSingleThreadExecutor()
  private val recognizer by lazy {
    TextRecognition.getClient(KoreanTextRecognizerOptions.Builder().build())
  }
  private val judge = CaptureJudge()
  private var capture: ImageCapture? = null
  @Volatile private var automatic = true
  @Volatile private var taking = false
  private var searchingSince = 0L
  private var guideChangedAt = 0L

  private val askCamera =
    registerForActivityResult(RequestPermission()) { granted ->
      if (granted) openCamera() else close(RESULT_DENIED)
    }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    WindowCompat.setDecorFitsSystemWindows(window, false)
    WindowCompat.getInsetsController(window, window.decorView).apply {
      isAppearanceLightStatusBars = true
      isAppearanceLightNavigationBars = true
    }
    screen = CaptureScreen(this)
    setContentView(screen)

    screen.close.setOnClickListener { finish() }
    screen.auto.setOnClickListener { choose(true) }
    screen.manual.setOnClickListener { choose(false) }
    screen.shoot.setOnClickListener { take() }
    choose(settings.getBoolean(KEY_AUTOMATIC, true))

    val granted = ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA)
    if (granted == PackageManager.PERMISSION_GRANTED) openCamera()
    else if (savedInstanceState == null) askCamera.launch(Manifest.permission.CAMERA)
  }

  override fun onDestroy() {
    super.onDestroy()
    analysisThread.shutdown()
    recognizer.close()
  }

  private val settings
    get() = getSharedPreferences("prescription_capture", Context.MODE_PRIVATE)

  /** 고른 방식은 다음 촬영에도 쓴다. */
  private fun choose(automatic: Boolean) {
    this.automatic = automatic
    settings.edit().putBoolean(KEY_AUTOMATIC, automatic).apply()
    judge.reset()
    searchingSince = SystemClock.elapsedRealtime()
    screen.showMode(automatic)
    guide(if (automatic) GUIDE_SEARCHING else GUIDE_MANUAL, now = true)
  }

  private fun openCamera() {
    val opening = ProcessCameraProvider.getInstance(this)
    opening.addListener(
      {
        if (isFinishing || isDestroyed) return@addListener
        try {
          bind(opening.get())
        } catch (e: Exception) {
          fail("C1")
        }
      },
      ContextCompat.getMainExecutor(this),
    )
  }

  private fun bind(provider: ProcessCameraProvider) {
    // 미리보기, 읽기, 사진이 모두 같은 범위를 보도록 비율을 맞춘다.
    val preview = Preview.Builder().setResolutionSelector(sized(null)).build()
    preview.surfaceProvider = screen.preview.surfaceProvider
    val analysis =
      ImageAnalysis.Builder()
        .setResolutionSelector(sized(Size(1440, 1080)))
        .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
        .build()
    analysis.setAnalyzer(analysisThread, ::look)
    val capture =
      ImageCapture.Builder()
        .setResolutionSelector(sized(Size(4000, 3000)))
        .setCaptureMode(ImageCapture.CAPTURE_MODE_MAXIMIZE_QUALITY)
        .setJpegQuality(95)
        .build()

    provider.unbindAll()
    val camera =
      provider.bindToLifecycle(this, CameraSelector.DEFAULT_BACK_CAMERA, preview, analysis, capture)
    this.capture = capture
    camera.cameraInfo.cameraState.observe(this) { state ->
      if (state.error?.type == CameraState.ErrorType.CRITICAL) fail("C1")
    }
    setUpLight(camera)
  }

  private fun setUpLight(camera: Camera) {
    if (!camera.cameraInfo.hasFlashUnit()) return
    var on = false
    screen.light.visibility = View.VISIBLE
    screen.light.setOnClickListener {
      on = !on
      camera.cameraControl.enableTorch(on)
      screen.showLight(on)
    }
  }

  private fun sized(size: Size?): ResolutionSelector {
    val selector =
      ResolutionSelector.Builder()
        .setAspectRatioStrategy(
          AspectRatioStrategy(AspectRatio.RATIO_4_3, AspectRatioStrategy.FALLBACK_RULE_AUTO)
        )
    if (size != null) {
      selector.setResolutionStrategy(
        ResolutionStrategy(size, ResolutionStrategy.FALLBACK_RULE_CLOSEST_LOWER_THEN_HIGHER)
      )
    }
    return selector.build()
  }

  /** 미리보기 한 장을 휴대폰 안에서 읽는다. 다 읽을 때까지 다음 장은 오지 않는다. */
  @OptIn(ExperimentalGetImage::class)
  private fun look(frame: ImageProxy) {
    val image = frame.image
    if (image == null || !automatic || taking) {
      frame.close()
      return
    }
    val rotation = frame.imageInfo.rotationDegrees
    val turned = rotation % 180 != 0
    val width = (if (turned) frame.height else frame.width).toFloat()
    val height = (if (turned) frame.width else frame.height).toFloat()
    val seenAt = SystemClock.elapsedRealtime()
    try {
      recognizer
        .process(InputImage.fromMediaImage(image, rotation))
        .addOnSuccessListener { onSeen(seenLines(it, width, height), seenAt) }
        .addOnCompleteListener { frame.close() }
    } catch (e: Exception) {
      // 화면을 닫는 중이면 인식기가 먼저 닫혔을 수 있다.
      frame.close()
    }
  }

  private fun seenLines(text: Text, width: Float, height: Float): List<SeenLine> =
    text.textBlocks.flatMap { it.lines }.mapNotNull { line ->
      line.boundingBox?.let {
        SeenLine(line.text, it.left / width, it.top / height, it.right / width, it.bottom / height)
      }
    }

  private fun onSeen(lines: List<SeenLine>, seenAt: Long) {
    if (!automatic || taking || isFinishing) return
    val late = SystemClock.elapsedRealtime() - searchingSince >= SUGGEST_MANUAL_MS
    when (judge.judge(lines, seenAt)) {
      Sight.READY -> take()
      Sight.HOLD_STILL -> guide(if (late) GUIDE_LATE else GUIDE_HOLD)
      Sight.CUT_OFF -> guide(GUIDE_CUT_OFF)
      Sight.TOO_FAR -> guide(GUIDE_TOO_FAR)
      Sight.SEARCHING -> guide(if (late) GUIDE_LATE else GUIDE_SEARCHING)
    }
  }

  /** 안내가 깜빡이듯 바뀌면 읽기 어려워 잠시 둔 뒤에 바꾼다. */
  private fun guide(text: String, now: Boolean = false) {
    val time = SystemClock.elapsedRealtime()
    if (screen.guide.text.toString() == text) return
    if (!now && time - guideChangedAt < KEEP_GUIDE_MS) return
    guideChangedAt = time
    screen.guide.text = text
  }

  private fun take() {
    val capture = capture ?: return
    if (taking) return
    taking = true
    screen.shoot.isEnabled = false
    screen.auto.isEnabled = false
    screen.manual.isEnabled = false
    guide(GUIDE_TAKING, now = true)

    val folder = photoDirectory(this).apply { mkdirs() }
    val file = File(folder, "${SystemClock.elapsedRealtimeNanos()}.jpg")
    capture.takePicture(
      ImageCapture.OutputFileOptions.Builder(file).build(),
      ContextCompat.getMainExecutor(this),
      object : ImageCapture.OnImageSavedCallback {
        override fun onImageSaved(output: ImageCapture.OutputFileResults) {
          // 저장하는 사이에 닫았으면 쓰지 않는다.
          if (isFinishing || isDestroyed) {
            file.delete()
            return
          }
          screen.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY)
          close(RESULT_OK, Intent().setData(Uri.fromFile(file)))
        }

        override fun onError(exception: ImageCaptureException) {
          file.delete()
          fail("C2")
        }
      },
    )
  }

  private fun fail(step: String) = close(RESULT_FAILED, Intent().putExtra(EXTRA_STEP, step))

  private fun close(result: Int, data: Intent? = null) {
    if (isFinishing) return
    setResult(result, data)
    finish()
  }

  companion object {
    const val RESULT_DENIED = RESULT_FIRST_USER
    const val RESULT_FAILED = RESULT_FIRST_USER + 1
    const val EXTRA_STEP = "step"
    private const val KEY_AUTOMATIC = "automatic"
    private const val SUGGEST_MANUAL_MS = 10_000L
    private const val KEEP_GUIDE_MS = 800L

    private const val GUIDE_SEARCHING = "약 이름이 다 보이게\n비춰 주세요"
    private const val GUIDE_TOO_FAR = "조금 더 가까이\n비춰 주세요"
    private const val GUIDE_CUT_OFF = "종이가 잘렸어요\n조금 멀리 들어 주세요"
    private const val GUIDE_HOLD = "좋아요\n그대로 들고 계세요"
    private const val GUIDE_LATE = "잘 안 찍히면 아래\n수동을 눌러 주세요"
    private const val GUIDE_MANUAL = "약 이름이 다 보이면\n찍기를 눌러 주세요"
    private const val GUIDE_TAKING = "찍고 있어요\n잠시만 그대로 계세요"
  }
}
