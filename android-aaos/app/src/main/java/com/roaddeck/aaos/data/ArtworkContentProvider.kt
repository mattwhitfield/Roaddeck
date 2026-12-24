package com.roaddeck.aaos.data

import android.content.ContentProvider
import android.content.ContentValues
import android.database.Cursor
import android.net.Uri
import android.os.ParcelFileDescriptor
import java.io.File
import java.io.FileNotFoundException
import java.security.MessageDigest

/** Exposes cached cover images to the AAOS media host through stable local content URIs. */
class ArtworkContentProvider : ContentProvider() {
    override fun onCreate(): Boolean = true

    override fun getType(uri: Uri): String {
        val name = uri.lastPathSegment.orEmpty()
        val file = File(requireNotNull(context).cacheDir, "$CACHE_DIR/$name")
        val signature = if (file.isFile) file.inputStream().use { input -> ByteArray(12).also { input.read(it) } } else byteArrayOf()
        return when {
            signature.size >= 8 && signature[0] == 0x89.toByte() && signature[1] == 0x50.toByte() -> "image/png"
            signature.size >= 12 && String(signature, 0, 4) == "RIFF" && String(signature, 8, 4) == "WEBP" -> "image/webp"
            else -> "image/jpeg"
        }
    }

    override fun openFile(uri: Uri, mode: String): ParcelFileDescriptor {
        if (mode != "r") throw FileNotFoundException("Artwork is read-only")
        val name = uri.lastPathSegment ?: throw FileNotFoundException()
        if (!name.matches(Regex("[a-f0-9]{64}\\.img"))) throw FileNotFoundException()
        val file = File(requireNotNull(context).cacheDir, "$CACHE_DIR/$name")
        if (!file.isFile) throw FileNotFoundException()
        return ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
    }

    override fun query(uri: Uri, projection: Array<out String>?, selection: String?, selectionArgs: Array<out String>?, sortOrder: String?): Cursor? = null
    override fun insert(uri: Uri, values: ContentValues?): Uri? = null
    override fun delete(uri: Uri, selection: String?, selectionArgs: Array<out String>?): Int = 0
    override fun update(uri: Uri, values: ContentValues?, selection: String?, selectionArgs: Array<out String>?): Int = 0

    companion object {
        const val CACHE_DIR = "shared-artwork"
    }
}

object ArtworkUriStore {
    @Synchronized
    fun store(context: android.content.Context, bytes: ByteArray): Uri {
        val hash = MessageDigest.getInstance("SHA-256").digest(bytes)
            .joinToString("") { (it.toInt() and 0xff).toString(16).padStart(2, '0') }
        val directory = File(context.cacheDir, ArtworkContentProvider.CACHE_DIR)
        if (!directory.isDirectory && !directory.mkdirs()) throw IllegalStateException("Cannot create artwork cache")
        val file = File(directory, "$hash.img")
        if (!file.isFile) file.writeBytes(bytes)
        return Uri.parse("content://${context.packageName}.artwork/$hash.img")
    }
}
