package expo.modules.prescriptionscanner

import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.camera.view.PreviewView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

/** 촬영 화면의 모양. 색과 크기는 앱의 theme.ts, scale.ts와 같은 규칙을 따른다. */
internal class CaptureScreen(context: Context) : LinearLayout(context) {
  // 폭 360, 높이 640을 기준으로 화면에 맞춰 같은 비율로 키운다.
  private val ratio =
    resources.configuration.run { minOf(screenWidthDp / 360f, screenHeightDp / 640f) }
      .coerceIn(1f, 1.7f)

  val close = button("닫기")
  val light = button("불 켜기").apply { visibility = INVISIBLE }
  val preview =
    PreviewView(context).apply {
      // 사진에 담기는 만큼을 자르지 않고 모두 보여 준다.
      scaleType = PreviewView.ScaleType.FIT_CENTER
      implementationMode = PreviewView.ImplementationMode.COMPATIBLE
      setBackgroundColor(Color.BLACK)
      importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
    }
  val guide =
    TextView(context).apply {
      setTextColor(TEXT)
      setTextSize(TypedValue.COMPLEX_UNIT_PX, textPx(24f))
      typeface = Typeface.DEFAULT_BOLD
      gravity = Gravity.CENTER
      minLines = 2
      ViewCompat.setAccessibilityLiveRegion(this, ViewCompat.ACCESSIBILITY_LIVE_REGION_POLITE)
    }
  val shoot = button("찍기", 24f).apply { fill(PRIMARY, null, PRIMARY_PRESSED) }
  val auto = button("자동")
  val manual = button("수동")

  init {
    orientation = VERTICAL
    setBackgroundColor(BACKGROUND)

    val top = LinearLayout(context)
    top.setPadding(px(16), px(8), px(16), px(8))
    top.addView(close, LayoutParams(WRAP_CONTENT, px(56)))
    top.addView(View(context), LayoutParams(0, 0, 1f))
    top.addView(light, LayoutParams(WRAP_CONTENT, px(56)))
    addView(top, LayoutParams(MATCH_PARENT, WRAP_CONTENT))

    val camera = FrameLayout(context).apply { setBackgroundColor(Color.BLACK) }
    camera.addView(preview, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
    addView(camera, LayoutParams(MATCH_PARENT, 0, 1f))

    val modes = LinearLayout(context)
    modes.addView(auto, LayoutParams(0, px(56), 1f).apply { marginEnd = px(5) })
    modes.addView(manual, LayoutParams(0, px(56), 1f).apply { marginStart = px(5) })

    val bottom = LinearLayout(context).apply { orientation = VERTICAL }
    bottom.setPadding(px(16), px(12), px(16), px(16))
    bottom.addView(guide, LayoutParams(MATCH_PARENT, WRAP_CONTENT))
    bottom.addView(shoot, LayoutParams(MATCH_PARENT, px(72)).apply { topMargin = px(12) })
    bottom.addView(modes, LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = px(12) })
    addView(bottom, LayoutParams(MATCH_PARENT, WRAP_CONTENT))

    ViewCompat.setOnApplyWindowInsetsListener(this) { view, insets ->
      val bars =
        insets.getInsets(
          WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
        )
      view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
      WindowInsetsCompat.CONSUMED
    }
  }

  fun showMode(automatic: Boolean) {
    choose(auto, "자동", automatic)
    choose(manual, "수동", !automatic)
    shoot.visibility = if (automatic) GONE else VISIBLE
  }

  fun showLight(on: Boolean) {
    light.text = if (on) "불 끄기" else "불 켜기"
  }

  private fun choose(button: Button, name: String, chosen: Boolean) {
    // 고른 것은 색과 함께 ✓로도 알린다.
    button.text = if (chosen) "✓ $name" else name
    button.contentDescription = "$name 촬영"
    ViewCompat.setStateDescription(button, if (chosen) "선택됨" else "선택 안 됨")
    if (chosen) button.fill(SOFT, ACCENT, SOFT_PRESSED)
    else button.fill(SURFACE, BORDER, SOFT_PRESSED)
    button.setTextColor(if (chosen) ACCENT else TEXT)
  }

  private fun button(label: String, size: Float = 18f) =
    Button(context).apply {
      text = label
      isAllCaps = false
      stateListAnimator = null
      typeface = Typeface.DEFAULT_BOLD
      setTextColor(TEXT)
      setTextSize(TypedValue.COMPLEX_UNIT_PX, textPx(size))
      setPadding(px(18), 0, px(18), 0)
      minWidth = px(88)
      minimumWidth = px(88)
      fill(SURFACE, BORDER, SOFT_PRESSED)
    }

  private fun Button.fill(color: Int, border: Int?, pressed: Int) {
    val shape =
      GradientDrawable().apply {
        setColor(color)
        cornerRadius = px(16).toFloat()
        border?.let { setStroke(px(2), it) }
      }
    background = RippleDrawable(ColorStateList.valueOf(pressed), shape, null)
  }

  private fun px(size: Int): Int = Math.round(size * ratio * resources.displayMetrics.density)

  /**
   * 이 화면은 넘겨 볼 수 없어 글씨가 커지면 카메라 화면이 그만큼 줄어든다.
   * 종이를 맞출 수 있게 휴대폰의 글씨 크기 설정은 1.3배까지만 따른다.
   */
  private fun textPx(size: Float): Float {
    val metrics = resources.displayMetrics
    val wanted = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, size * ratio, metrics)
    return minOf(wanted, size * ratio * metrics.density * MAX_FONT_SCALE)
  }

  private companion object {
    const val MAX_FONT_SCALE = 1.3f
    val BACKGROUND = Color.parseColor("#FFF9F2")
    val SURFACE = Color.parseColor("#FFFFFF")
    val TEXT = Color.parseColor("#34302D")
    val BORDER = Color.parseColor("#8F8072")
    val PRIMARY = Color.parseColor("#F28C38")
    val PRIMARY_PRESSED = Color.parseColor("#E27C28")
    val ACCENT = Color.parseColor("#A04A0C")
    val SOFT = Color.parseColor("#FFF0DF")
    val SOFT_PRESSED = Color.parseColor("#FFE3C7")
  }
}
