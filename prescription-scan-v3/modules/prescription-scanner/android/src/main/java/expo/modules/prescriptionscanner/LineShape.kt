package expo.modules.prescriptionscanner

import com.google.mlkit.vision.text.Text
import kotlin.math.hypot

/** 줄을 가운데에서 반듯하게 돌려놓은 자리와, 원래의 기울기 */
internal class LineShape(
  val x: Double,
  val y: Double,
  val width: Double,
  val height: Double,
  /** 오른쪽으로 1픽셀 갈 때 내려가는 픽셀. 옆으로 누웠거나 뒤집힌 줄은 null */
  val slope: Double?,
)

/** 감싼 상자(boundingBox)는 기운 만큼 커지므로 네 꼭짓점으로 잰다. */
internal fun lineShape(line: Text.Line): LineShape? {
  // 글을 읽는 방향의 왼쪽 위부터 시계 방향이다.
  val corners = line.cornerPoints?.takeIf { it.size == 4 }
  if (corners == null) {
    val box = line.boundingBox ?: return null
    return LineShape(
      box.left.toDouble(),
      box.top.toDouble(),
      box.width().toDouble(),
      box.height().toDouble(),
      null,
    )
  }
  val (topLeft, topRight, bottomRight, bottomLeft) = corners
  val dx = (topRight.x - topLeft.x + bottomRight.x - bottomLeft.x) / 2.0
  val dy = (topRight.y - topLeft.y + bottomRight.y - bottomLeft.y) / 2.0
  val width = hypot(dx, dy)
  val height =
    hypot(
      (bottomLeft.x - topLeft.x + bottomRight.x - topRight.x) / 2.0,
      (bottomLeft.y - topLeft.y + bottomRight.y - topRight.y) / 2.0,
    )
  return LineShape(
    corners.sumOf { it.x } / 4.0 - width / 2,
    corners.sumOf { it.y } / 4.0 - height / 2,
    width,
    height,
    if (dx > 0 && dy in -dx..dx) dy / dx else null,
  )
}
