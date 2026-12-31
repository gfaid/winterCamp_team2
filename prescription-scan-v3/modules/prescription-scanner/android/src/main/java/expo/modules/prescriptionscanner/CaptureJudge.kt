package expo.modules.prescriptionscanner

import kotlin.math.abs

/** 미리보기 한 장에서 읽은 줄. 위치는 화면의 폭과 높이를 1로 본 값이다. */
internal data class SeenLine(
  val text: String,
  val left: Float,
  val top: Float,
  val right: Float,
  val bottom: Float,
)

internal enum class Sight {
  /** 약봉투나 처방전이 보이지 않는다. */
  SEARCHING,
  TOO_FAR,
  /** 글자가 화면 가장자리에서 잘린다. */
  CUT_OFF,
  /** 잘 보이지만 아직 움직인다. */
  HOLD_STILL,
  /** 지금 찍으면 된다. */
  READY,
}

/** 자동 촬영에서 언제 찍을지 정한다. Android에 기대지 않는다. */
internal class CaptureJudge {
  private var previous: Map<String, SeenLine> = emptyMap()
  private var stillSince: Long? = null

  fun reset() {
    previous = emptyMap()
    stillSince = null
  }

  fun judge(lines: List<SeenLine>, now: Long): Sight {
    val sight = look(lines)
    if (sight != Sight.HOLD_STILL) {
      reset()
      return sight
    }
    // 같은 글자가 둘이면 어느 것과 견줄지 알 수 없다.
    val current = lines.groupBy { it.text }.mapNotNull { (text, same) -> same.singleOrNull()?.let { text to it } }.toMap()
    val since = stillSince
    if (since == null || !isStill(current)) {
      previous = current
      stillSince = now
      return Sight.HOLD_STILL
    }
    previous = current
    return if (now - since >= STILL_MS) Sight.READY else Sight.HOLD_STILL
  }

  private fun look(lines: List<SeenLine>): Sight {
    val text = lines.joinToString("\n") { it.text.replace(" ", "") }
    if (lines.size < MIN_LINES || WORDS.findAll(text).take(MIN_WORDS).count() < MIN_WORDS) {
      return Sight.SEARCHING
    }
    if (lines.count { it.left < EDGE || it.right > 1 - EDGE } >= CUT_LINES) return Sight.CUT_OFF
    val width = lines.maxOf { it.right } - lines.minOf { it.left }
    return if (width < MIN_WIDTH) Sight.TOO_FAR else Sight.HOLD_STILL
  }

  /** 앞 장과 똑같이 읽힌 줄들이 거의 제자리에 있는지. 흔들리면 글자도 다르게 읽힌다. */
  private fun isStill(current: Map<String, SeenLine>): Boolean {
    val moves =
      current.mapNotNull { (text, line) ->
        previous[text]?.let { maxOf(abs(line.left - it.left), abs(line.top - it.top)) }
      }
    return moves.size >= MIN_SAME && moves.sorted()[moves.size / 2] <= MAX_MOVE
  }

  private companion object {
    const val MIN_LINES = 8
    const val MIN_WORDS = 2
    const val MIN_WIDTH = 0.45f
    const val EDGE = 0.01f
    const val CUT_LINES = 2
    const val MIN_SAME = 3
    const val MAX_MOVE = 0.015f
    const val STILL_MS = 700L
    val WORDS =
      Regex(
        "처방|조제|약품|약제비|투약|투여|복약|복용|약국|용법|식후|식전|일분|캡슐|시럽|밀리그|[가-힣]정(?![가-힣])|\\dmg",
        RegexOption.IGNORE_CASE,
      )
  }
}
