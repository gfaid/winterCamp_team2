package expo.modules.prescriptionscanner

import android.media.ExifInterface
import com.google.mlkit.vision.text.Text
import java.io.File
import kotlin.math.abs

/** 이보다 짧은 줄("1", "3")은 방향을 잘못 재기 쉽다. */
private const val MIN_LETTERS = 4

/**
 * 글이 바로 보이려면 사진을 시계 방향으로 몇 도 돌려야 하는지. 이미 바르면 0이다. 절반이 넘는 줄이 같은
 * 쪽을 볼 때만 돌린다.
 */
internal fun neededTurn(text: Text): Int {
  val turns =
    text.textBlocks
      .flatMap { it.lines }
      .filter { line -> line.text.count { !it.isWhitespace() } >= MIN_LETTERS }
      .mapNotNull(::turnOf)
  val (turn, count) =
    turns.groupingBy { it }.eachCount().maxByOrNull { it.value }?.toPair() ?: return 0
  return if (count * 2 > turns.size) turn else 0
}

/** 글을 읽는 방향이 아래면 270, 왼쪽이면 180, 위면 90 */
private fun turnOf(line: Text.Line): Int? {
  val (topLeft, topRight) = line.cornerPoints?.takeIf { it.size == 4 } ?: return null
  val dx = topRight.x - topLeft.x
  val dy = topRight.y - topLeft.y
  return when {
    abs(dx) >= abs(dy) -> if (dx >= 0) 0 else 180
    dy > 0 -> 270
    else -> 90
  }
}

/** 사진에 적힌 방향 → 시계 방향으로 돌릴 각도. 카메라는 좌우가 뒤집힌 사진을 만들지 않는다. */
private val DEGREES =
  mapOf(
    ExifInterface.ORIENTATION_UNDEFINED to 0,
    ExifInterface.ORIENTATION_NORMAL to 0,
    ExifInterface.ORIENTATION_ROTATE_90 to 90,
    ExifInterface.ORIENTATION_ROTATE_180 to 180,
    ExifInterface.ORIENTATION_ROTATE_270 to 270,
  )

/** 사진을 바로 세우려면 돌려야 하는 각도. 뒤집힌 사진이면 짐작하지 않고 실패한다. */
internal fun photoDegrees(exif: ExifInterface): Int =
  DEGREES[exif.getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)]
    ?: error("Unexpected orientation")

/** 사진은 다시 만들지 않고 적힌 방향만 고친다. 글자를 읽을 때와 가릴 때 모두 이 방향을 따른다. */
internal fun turnPhoto(file: File, turn: Int) {
  val exif = ExifInterface(file.path)
  val degrees = (photoDegrees(exif) + turn) % 360
  // 0도는 UNDEFINED도 있으므로 뒤에 적힌 NORMAL을 쓴다.
  val orientation = DEGREES.entries.last { it.value == degrees }.key
  exif.setAttribute(ExifInterface.TAG_ORIENTATION, orientation.toString())
  exif.saveAttributes()
}
