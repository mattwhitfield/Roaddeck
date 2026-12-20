package com.roaddeck.aaos.data

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import java.io.ByteArrayOutputStream
import kotlin.math.abs

data class CoverPreset(
    val id: String,
    val name: String
)

/**
 * Generates 20 distinct minimalist album cover bitmaps plus the navy-and-accent
 * Folder-Waveform icon matching the RoadDeck app icon art style.
 */
object CoverArtPack {

    private const val SIZE = 512
    private const val ICON_NAVY = "#07213E"

    val presets: List<CoverPreset> = listOf(
        CoverPreset("midnight-contour", "Midnight Contour"),
        CoverPreset("solar-horizon", "Solar Horizon"),
        CoverPreset("signal-rings", "Signal Rings"),
        CoverPreset("brutalist-arch", "Brutalist Arch"),
        CoverPreset("emerald-ridge", "Emerald Ridge"),
        CoverPreset("prism-drift", "Prism Drift"),
        CoverPreset("vinyl-groove", "Vinyl Groove"),
        CoverPreset("lunar-phase", "Lunar Phase"),
        CoverPreset("cobalt-wave", "Cobalt Wave"),
        CoverPreset("desert-dunes", "Desert Dunes"),
        CoverPreset("kinetic-bars", "Kinetic Bars"),
        CoverPreset("nordic-fjord", "Nordic Fjord"),
        CoverPreset("bauhaus-blocks", "Bauhaus Grid"),
        CoverPreset("amber-pulse", "Amber Pulse"),
        CoverPreset("pacific-grid", "Pacific Grid"),
        CoverPreset("glass-stripes", "Glass Stripes"),
        CoverPreset("monolith-mist", "Monolith Mist"),
        CoverPreset("coral-echo", "Coral Echo"),
        CoverPreset("starfield-orbit", "Starfield Orbit"),
        CoverPreset("jade-bamboo", "Jade Frequency")
    )

    private val bytesCache = HashMap<String, ByteArray>()

    fun byId(id: String): CoverPreset? = presets.firstOrNull { it.id == id }

    /** Stable FNV-1a hash matching the web version so every folder path maps deterministically. */
    fun hashFolderPath(folderPath: String): Long {
        var hash = 2166136261L
        val normalized = folderPath.trim().lowercase().ifEmpty { "root" }
        for (ch in normalized) {
            hash = hash xor ch.code.toLong()
            hash = (hash * 16777619L) and 0xFFFFFFFFL
        }
        return hash and 0xFFFFFFFFL
    }

    fun deterministicPresetFor(folderPath: String): CoverPreset {
        val index = (hashFolderPath(folderPath) % presets.size).toInt()
        return presets[abs(index)]
    }

    fun deterministicBytesFor(folderPath: String): ByteArray {
        val preset = deterministicPresetFor(folderPath)
        return presetBytes(preset.id)
    }

    fun presetBytes(presetId: String): ByteArray {
        bytesCache[presetId]?.let { return it }
        val bitmap = renderPresetBitmap(presetId)
        val out = ByteArrayOutputStream()
        bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)
        val bytes = out.toByteArray()
        bytesCache[presetId] = bytes
        return bytes
    }

    fun renderFolderWaveformBytes(accentColorInt: Int): ByteArray {
        val key = "folder_waveform_$accentColorInt"
        bytesCache[key]?.let { return it }
        val bitmap = Bitmap.createBitmap(SIZE, SIZE, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val navy = Color.parseColor(ICON_NAVY)

        canvas.drawColor(navy)

        val folderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = accentColorInt
            style = Paint.Style.FILL
        }

        // Folder body on the left (scaled 2x from 256 viewport)
        val folderPath = Path().apply {
            moveTo(72f, 184f)
            quadTo(72f, 144f, 112f, 144f)
            lineTo(184f, 144f)
            quadTo(202f, 144f, 214f, 160f)
            lineTo(232f, 184f)
            lineTo(276f, 184f)
            quadTo(312f, 184f, 312f, 220f)
            lineTo(312f, 344f)
            quadTo(312f, 380f, 276f, 380f)
            lineTo(108f, 380f)
            quadTo(72f, 380f, 72f, 344f)
            close()
        }
        canvas.drawPath(folderPath, folderPaint)

        val wavePath = Path().apply {
            moveTo(236f, 282f)
            lineTo(268f, 282f)
            lineTo(288f, 228f)
            lineTo(312f, 348f)
            lineTo(340f, 184f)
            lineTo(368f, 376f)
            lineTo(396f, 224f)
            lineTo(420f, 324f)
            lineTo(436f, 282f)
            lineTo(460f, 282f)
        }

        val cutoutPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = navy
            style = Paint.Style.STROKE
            strokeWidth = 32f
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
        }
        val wavePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = accentColorInt
            style = Paint.Style.STROKE
            strokeWidth = 17f
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
        }

        canvas.drawPath(wavePath, cutoutPaint)
        canvas.drawPath(wavePath, wavePaint)

        val out = ByteArrayOutputStream()
        bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)
        val bytes = out.toByteArray()
        bytesCache[key] = bytes
        return bytes
    }

    fun renderPresetBitmap(presetId: String): Bitmap {
        val bmp = Bitmap.createBitmap(SIZE, SIZE, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        val p = Paint(Paint.ANTI_ALIAS_FLAG)
        val s = SIZE.toFloat()

        when (presetId) {
            "solar-horizon" -> {
                p.shader = LinearGradient(0f, 0f, 0f, s, intArrayOf(Color.parseColor("#1E1B2E"), Color.parseColor("#C8553D"), Color.parseColor("#F2A65A")), null, Shader.TileMode.CLAMP)
                c.drawRect(0f, 0f, s, s, p); p.shader = null
                p.color = Color.parseColor("#FFD166"); c.drawCircle(256f, 274f, 118f, p)
                p.color = Color.parseColor("#14111D"); c.drawRect(0f, 274f, s, s, p)
                p.color = Color.parseColor("#55F2A65A")
                c.drawRoundRect(RectF(118f, 294f, 394f, 302f), 4f, 4f, p)
                c.drawRoundRect(RectF(150f, 318f, 362f, 325f), 4f, 4f, p)
                c.drawRoundRect(RectF(184f, 340f, 328f, 346f), 3f, 3f, p)
            }
            "signal-rings" -> {
                c.drawColor(Color.parseColor("#09131F"))
                p.style = Paint.Style.STROKE; p.strokeWidth = 18f
                val rings = listOf(200f to "#0B3B66", 152f to "#0E5A9E", 104f to "#018AFD", 56f to "#7CC4FF")
                rings.forEach { (r, col) -> p.color = Color.parseColor(col); c.drawCircle(256f, 256f, r, p) }
                p.style = Paint.Style.FILL; p.color = Color.WHITE; c.drawCircle(256f, 256f, 18f, p)
            }
            "brutalist-arch" -> {
                c.drawColor(Color.parseColor("#1C1F26"))
                p.color = Color.parseColor("#2E3542"); c.drawRoundRect(RectF(96f, 80f, 416f, 680f), 160f, 160f, p)
                p.color = Color.parseColor("#E8922D"); c.drawRoundRect(RectF(156f, 156f, 356f, 680f), 100f, 100f, p)
                p.color = Color.parseColor("#111419"); c.drawRoundRect(RectF(214f, 248f, 298f, 680f), 42f, 42f, p)
            }
            "emerald-ridge" -> {
                p.shader = LinearGradient(0f, 0f, 0f, s, Color.parseColor("#0A2322"), Color.parseColor("#154D46"), Shader.TileMode.CLAMP)
                c.drawRect(0f, 0f, s, s, p); p.shader = null
                p.color = Color.parseColor("#D06EE7B7"); c.drawCircle(364f, 136f, 54f, p)
                drawPolygon(c, p, "#0F3530", floatArrayOf(0f,370f, 156f,196f, 312f,350f, 432f,248f, 512f,330f, 512f,512f, 0f,512f))
                drawPolygon(c, p, "#081E1C", floatArrayOf(0f,420f, 120f,308f, 268f,426f, 392f,298f, 512f,402f, 512f,512f, 0f,512f))
            }
            "prism-drift" -> {
                p.shader = LinearGradient(0f, 0f, s, s, Color.parseColor("#18122B"), Color.parseColor("#393053"), Shader.TileMode.CLAMP)
                c.drawRect(0f, 0f, s, s, p); p.shader = null
                drawPolygon(c, p, "#88635985", floatArrayOf(256f,82f, 430f,384f, 82f,384f))
                p.color = Color.parseColor("#C4B5FD"); p.style = Paint.Style.STROKE; p.strokeWidth = 6f
                val tri = Path().apply { moveTo(256f,136f); lineTo(382f,354f); lineTo(130f,354f); close() }
                c.drawPath(tri, p); p.style = Paint.Style.FILL
                drawPolygon(c, p, "#B88B7AF5", floatArrayOf(316f,256f, 512f,216f, 512f,324f))
                drawPolygon(c, p, "#CC38BDF8", floatArrayOf(316f,256f, 512f,256f, 512f,292f))
            }
            "vinyl-groove" -> {
                c.drawColor(Color.parseColor("#151518"))
                p.color = Color.parseColor("#09090B"); c.drawCircle(256f, 256f, 204f, p)
                p.style = Paint.Style.STROKE; p.strokeWidth = 2f; p.color = Color.parseColor("#1AFFFFFF")
                for (r in 104..190 step 16) c.drawCircle(256f, 256f, r.toFloat(), p)
                p.style = Paint.Style.FILL; p.color = Color.parseColor("#E05D44"); c.drawCircle(256f, 256f, 76f, p)
                p.color = Color.parseColor("#151518"); c.drawCircle(256f, 256f, 14f, p)
            }
            "lunar-phase" -> {
                c.drawColor(Color.parseColor("#0C1017"))
                p.color = Color.parseColor("#33E2E8F0"); c.drawCircle(96f, 256f, 36f, p); c.drawCircle(416f, 256f, 36f, p)
                p.color = Color.parseColor("#A0E2E8F0"); c.drawCircle(180f, 256f, 36f, p); c.drawCircle(332f, 256f, 36f, p)
                p.color = Color.parseColor("#0C1017"); c.drawCircle(196f, 256f, 30f, p); c.drawCircle(316f, 256f, 30f, p)
                p.color = Color.parseColor("#F4F6F8"); c.drawCircle(256f, 256f, 46f, p)
            }
            "cobalt-wave" -> {
                c.drawColor(Color.parseColor("#081C38"))
                drawWaveBand(c, p, 170f, 48f, "#0E3E78")
                drawWaveBand(c, p, 264f, 52f, "#018AFD")
                drawWaveBand(c, p, 366f, 36f, "#5CC2FF")
            }
            "desert-dunes" -> {
                p.shader = LinearGradient(0f, 0f, 0f, s, Color.parseColor("#2D1E2F"), Color.parseColor("#A85C3E"), Shader.TileMode.CLAMP)
                c.drawRect(0f, 0f, s, s, p); p.shader = null
                p.color = Color.parseColor("#E0FDE68A"); c.drawCircle(152f, 144f, 44f, p)
                drawWaveBand(c, p, 316f, 44f, "#B5603E")
                drawWaveBand(c, p, 386f, 38f, "#7D3B2B")
                drawWaveBand(c, p, 446f, 26f, "#3D1C1B")
            }
            "kinetic-bars" -> {
                c.drawColor(Color.parseColor("#101318"))
                val heights = listOf(92f, 216f, 316f, 148f, 264f, 112f, 200f, 60f)
                heights.forEachIndexed { idx, h ->
                    val x = 64f + idx * 52f
                    p.color = if (idx % 2 == 1) Color.parseColor("#018AFD") else Color.parseColor("#E6F4F6F8")
                    c.drawRoundRect(RectF(x, 256f - h / 2f, x + 28f, 256f + h / 2f), 14f, 14f, p)
                }
            }
            "nordic-fjord" -> {
                p.shader = LinearGradient(0f, 0f, 0f, s, Color.parseColor("#1E293B"), Color.parseColor("#64748B"), Shader.TileMode.CLAMP)
                c.drawRect(0f, 0f, s, s, p); p.shader = null
                drawPolygon(c, p, "#0F172A", floatArrayOf(0f,120f, 198f,296f, 0f,340f))
                drawPolygon(c, p, "#1E293B", floatArrayOf(512f,96f, 290f,296f, 512f,340f))
                p.color = Color.parseColor("#0B1320"); c.drawRect(0f, 330f, s, s, p)
                p.color = Color.parseColor("#D9F1F5F9"); c.drawCircle(256f, 148f, 24f, p)
            }
            "bauhaus-blocks" -> {
                c.drawColor(Color.parseColor("#EAE4D8"))
                p.color = Color.parseColor("#D1493E"); c.drawRect(48f, 48f, 248f, 248f, p)
                p.color = Color.parseColor("#1D4ED8"); c.drawCircle(364f, 148f, 100f, p)
                drawPolygon(c, p, "#141414", floatArrayOf(48f,464f, 248f,264f, 248f,464f))
                p.color = Color.parseColor("#E8922D"); c.drawRoundRect(RectF(264f, 264f, 464f, 464f), 100f, 100f, p)
            }
            "amber-pulse" -> {
                p.shader = RadialGradient(256f, 256f, 280f, intArrayOf(Color.parseColor("#F59E0B"), Color.parseColor("#9A3412"), Color.parseColor("#140C08")), null, Shader.TileMode.CLAMP)
                c.drawRect(0f, 0f, s, s, p); p.shader = null
                p.style = Paint.Style.STROKE; p.strokeWidth = 3f; p.color = Color.parseColor("#88FDE68A")
                c.drawCircle(256f, 256f, 128f, p); c.drawCircle(256f, 256f, 76f, p)
                p.style = Paint.Style.FILL; p.color = Color.parseColor("#FFFBEB"); c.drawCircle(256f, 256f, 24f, p)
            }
            "pacific-grid" -> {
                c.drawColor(Color.parseColor("#09111E"))
                p.color = Color.parseColor("#CC38BDF8"); c.drawCircle(256f, 186f, 88f, p)
                p.color = Color.parseColor("#09111E"); c.drawRect(0f, 248f, s, s, p)
                p.color = Color.parseColor("#660EA5E9"); p.strokeWidth = 2.5f
                listOf(280f, 316f, 362f, 422f).forEach { y -> c.drawLine(0f, y, s, y, p) }
                listOf(-40f, 100f, 256f, 412f, 552f).forEach { x -> c.drawLine(256f, 248f, x, s, p) }
            }
            "glass-stripes" -> {
                c.drawColor(Color.parseColor("#13161F"))
                c.save(); c.rotate(-24f, 256f, 256f)
                listOf(60f to "#1E293B", 132f to "#334155", 204f to "#018AFD", 290f to "#B838BDF8", 362f to "#1E293B").forEach { (y, col) ->
                    p.color = Color.parseColor(col); c.drawRect(-120f, y, 640f, y + 48f, p)
                }
                c.restore()
            }
            "monolith-mist" -> {
                p.shader = LinearGradient(0f, 0f, 0f, s, intArrayOf(Color.parseColor("#334155"), Color.parseColor("#64748B"), Color.parseColor("#CBD5E1")), null, Shader.TileMode.CLAMP)
                c.drawRect(0f, 0f, s, s, p); p.shader = null
                p.color = Color.parseColor("#0F172A"); c.drawRect(176f, 108f, 336f, 418f, p)
                p.color = Color.parseColor("#88F8FAFC"); c.drawRect(176f, 108f, 336f, 114f, p)
            }
            "coral-echo" -> {
                c.drawColor(Color.parseColor("#2A1215"))
                listOf(240f to "#A67F1D1D", 176f to "#99DC2626", 116f to "#E0F97352", 56f to "#FED7AA").forEach { (r, col) ->
                    p.color = Color.parseColor(col); c.drawCircle(164f, 348f, r, p)
                }
            }
            "starfield-orbit" -> {
                c.drawColor(Color.parseColor("#090B14"))
                p.style = Paint.Style.STROKE; p.strokeWidth = 3f; p.color = Color.parseColor("#88818CF8")
                c.save(); c.rotate(-22f, 256f, 256f); c.drawOval(RectF(60f, 184f, 452f, 328f), p); c.restore()
                c.save(); c.rotate(28f, 256f, 256f); c.drawOval(RectF(60f, 184f, 452f, 328f), p); c.restore()
                p.style = Paint.Style.FILL; p.color = Color.parseColor("#4F46E5"); c.drawCircle(256f, 256f, 58f, p)
                p.color = Color.parseColor("#FDE68A"); c.drawCircle(408f, 184f, 12f, p)
                p.color = Color.parseColor("#38BDF8"); c.drawCircle(122f, 162f, 8f, p)
            }
            "jade-bamboo" -> {
                c.drawColor(Color.parseColor("#0A1A14"))
                p.style = Paint.Style.STROKE; p.strokeWidth = 10f; p.strokeCap = Paint.Cap.ROUND
                listOf(-110f to "#10B981", -60f to "#A86EE7B7", 70f to "#80059669").forEach { (amp, col) ->
                    p.color = Color.parseColor(col)
                    val path = Path().apply {
                        moveTo(56f, 256f)
                        quadTo(106f, 256f + amp, 156f, 256f)
                        quadTo(206f, 256f - amp, 256f, 256f)
                        quadTo(306f, 256f + amp, 356f, 256f)
                        quadTo(406f, 256f - amp, 456f, 256f)
                    }
                    c.drawPath(path, p)
                }
            }
            else -> { // midnight-contour
                p.shader = LinearGradient(0f, 0f, s, s, Color.parseColor("#071B34"), Color.parseColor("#0D3B66"), Shader.TileMode.CLAMP)
                c.drawRect(0f, 0f, s, s, p); p.shader = null
                p.style = Paint.Style.STROKE; p.strokeWidth = 3f; p.color = Color.parseColor("#7838BDF8")
                for (i in 0..6) {
                    val y = 120f + i * 50f
                    val path = Path().apply {
                        moveTo(-20f, y)
                        quadTo(130f, y - 70f, 260f, y + 20f)
                        quadTo(390f, y + 90f, 540f, y - 10f)
                    }
                    c.drawPath(path, p)
                }
                p.style = Paint.Style.FILL; p.color = Color.parseColor("#DC018AFD"); c.drawCircle(380f, 142f, 46f, p)
            }
        }
        return bmp
    }

    private fun drawPolygon(canvas: Canvas, paint: Paint, hex: String, coords: FloatArray) {
        paint.color = Color.parseColor(hex)
        val path = Path()
        path.moveTo(coords[0], coords[1])
        for (i in 2 until coords.size step 2) path.lineTo(coords[i], coords[i + 1])
        path.close()
        canvas.drawPath(path, paint)
    }

    private fun drawWaveBand(canvas: Canvas, paint: Paint, y: Float, amp: Float, hex: String) {
        paint.color = Color.parseColor(hex)
        val path = Path().apply {
            moveTo(0f, y)
            cubicTo(128f, y - amp, 256f, y + amp, 384f, y)
            cubicTo(448f, y - amp * 0.5f, 480f, y - amp * 0.2f, 512f, y)
            lineTo(512f, SIZE.toFloat())
            lineTo(0f, SIZE.toFloat())
            close()
        }
        canvas.drawPath(path, paint)
    }
}
