package expo.modules.prescriptionscanner

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.media.ExifInterface
import android.net.Uri
import android.util.Base64
import java.io.ByteArrayOutputStream
import kotlin.math.ceil

/**
 * keep 밖과 hide를 검게 칠한 JPEG의 base64. 파일로 남기지 않고, 새로 그리므로 촬영 위치 같은
 * 사진 정보도 따라가지 않는다.
 */
internal fun maskImage(
  uri: String,
  size: List<Int>,
  keep: List<Float>,
  hide: List<List<Float>>,
  maxEdge: Int,
): String {
  val file = requireNotNull(Uri.parse(uri).takeIf { it.scheme == "file" }?.path)
  val photo = requireNotNull(BitmapFactory.decodeFile(file))
  try {
    val upright = uprightMatrix(file, photo)
    val page = RectF(0f, 0f, photo.width.toFloat(), photo.height.toFloat())
    upright.mapRect(page)
    // 크기가 다르면 글자를 읽을 때와 좌표가 달라 엉뚱한 곳을 가린다.
    check(size == listOf(page.width().toInt(), page.height().toInt()))

    val keepPath = quadPath(keep)
    val area = RectF()
    keepPath.computeBounds(area, true)
    check(area.intersect(page))
    val scale = minOf(1f, maxEdge / maxOf(area.width(), area.height()))
    val result =
      Bitmap.createBitmap(
        ceil(area.width() * scale).toInt().coerceIn(1, maxEdge),
        ceil(area.height() * scale).toInt().coerceIn(1, maxEdge),
        Bitmap.Config.ARGB_8888,
      )
    try {
      val canvas = Canvas(result)
      canvas.drawColor(Color.BLACK)
      canvas.scale(scale, scale)
      canvas.translate(-area.left, -area.top)
      canvas.clipPath(keepPath)
      canvas.drawBitmap(photo, upright, Paint(Paint.FILTER_BITMAP_FLAG))
      val black = Paint().apply { color = Color.BLACK }
      hide.forEach { canvas.drawPath(quadPath(it), black) }

      val bytes = ByteArrayOutputStream()
      check(result.compress(Bitmap.CompressFormat.JPEG, 80, bytes))
      return Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP)
    } finally {
      result.recycle()
    }
  } finally {
    photo.recycle()
  }
}

/** 사진에 적힌 방향대로 바로 세우고 왼쪽 위를 (0, 0)으로 맞춘다. */
private fun uprightMatrix(file: String, photo: Bitmap): Matrix {
  val degrees =
    when (
      ExifInterface(file)
        .getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
    ) {
      ExifInterface.ORIENTATION_UNDEFINED,
      ExifInterface.ORIENTATION_NORMAL -> 0f
      ExifInterface.ORIENTATION_ROTATE_90 -> 90f
      ExifInterface.ORIENTATION_ROTATE_180 -> 180f
      ExifInterface.ORIENTATION_ROTATE_270 -> 270f
      // 카메라는 뒤집힌 사진을 만들지 않는다. 짐작해서 가리지 않는다.
      else -> error("Unexpected orientation")
    }
  val matrix = Matrix().apply { setRotate(degrees) }
  val bounds = RectF(0f, 0f, photo.width.toFloat(), photo.height.toFloat())
  matrix.mapRect(bounds)
  matrix.postTranslate(-bounds.left, -bounds.top)
  return matrix
}

private fun quadPath(points: List<Float>): Path {
  require(points.size == 8 && points.all { it.isFinite() })
  return Path().apply {
    moveTo(points[0], points[1])
    lineTo(points[2], points[3])
    lineTo(points[4], points[5])
    lineTo(points[6], points[7])
    close()
  }
}
