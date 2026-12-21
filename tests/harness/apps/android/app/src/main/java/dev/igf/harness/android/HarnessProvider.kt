package dev.igf.harness.android

import android.content.ContentProvider
import android.content.ContentValues
import android.database.Cursor
import android.database.MatrixCursor
import android.net.Uri

class HarnessProvider : ContentProvider() {
    override fun onCreate() = true

    override fun query(
        uri: Uri,
        projection: Array<out String>?,
        selection: String?,
        selectionArgs: Array<out String>?,
        sortOrder: String?,
    ): Cursor {
        return MatrixCursor(arrayOf("_id", "name", "value")).apply {
            addRow(arrayOf(1, "provider", uri.toString()))
        }
    }

    override fun getType(uri: Uri) = "vnd.android.cursor.item/vnd.igf.harness"
    override fun insert(uri: Uri, values: ContentValues?) = uri
    override fun delete(uri: Uri, selection: String?, selectionArgs: Array<out String>?) = 0
    override fun update(uri: Uri, values: ContentValues?, selection: String?, selectionArgs: Array<out String>?) = 0
}
