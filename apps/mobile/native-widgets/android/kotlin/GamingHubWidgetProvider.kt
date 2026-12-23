package __WIDGET_PACKAGE__

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import java.io.BufferedReader
import java.io.File
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.Executors

class GamingHubWidgetProvider : AppWidgetProvider() {

    companion object {
        const val ACTION_REFRESH = "__WIDGET_PACKAGE__.ACTION_REFRESH_WIDGET"
        private const val API_ORIGIN = "https://gaminghub-api.gaminghub-api.workers.dev"
        private const val MATCHES_API_URL = "$API_ORIGIN/api/v1/esports/matches"
        private val executor = Executors.newSingleThreadExecutor()
    }

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        if (appWidgetIds.isEmpty()) return
        val pendingResult = goAsync()
        executor.execute {
            try {
                val favorites = loadFavoriteTeams(context)
                val matches = fetchWidgetMatches(favorites)
                for (widgetId in appWidgetIds) {
                    val views = buildRemoteViews(context, matches)
                    appWidgetManager.updateAppWidget(widgetId, views)
                }
            } finally {
                pendingResult.finish()
            }
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action == ACTION_REFRESH) {
            val manager = AppWidgetManager.getInstance(context)
            val component = ComponentName(context, GamingHubWidgetProvider::class.java)
            val ids = manager.getAppWidgetIds(component)
            if (ids.isNotEmpty()) {
                onUpdate(context, manager, ids)
            }
        }
    }

    private data class FavoriteMatchers(
        val tags: Set<String>,
        val names: Set<String>
    )

    private data class WidgetMatchItem(
        val gameName: String,
        val status: String,
        val isLive: Boolean,
        val isFavorite: Boolean,
        val homeName: String,
        val awayName: String,
        val homeLogo: Bitmap?,
        val awayLogo: Bitmap?,
        val centerText: String,
        val metaLine: String
    )

    private fun loadFavoriteTeams(context: Context): FavoriteMatchers {
        return try {
            val file = File(context.filesDir, "widget_favorites.json")
            if (!file.exists()) return FavoriteMatchers(emptySet(), emptySet())
            val obj = JSONObject(file.readText())
            val tags = mutableSetOf<String>()
            val names = mutableSetOf<String>()
            val tagsArr = obj.optJSONArray("tags")
            if (tagsArr != null) {
                for (i in 0 until tagsArr.length()) {
                    val v = tagsArr.optString(i, "").trim().lowercase(Locale.US)
                    if (v.isNotEmpty()) tags.add(v)
                }
            }
            val namesArr = obj.optJSONArray("names")
            if (namesArr != null) {
                for (i in 0 until namesArr.length()) {
                    val v = namesArr.optString(i, "").trim().lowercase(Locale.US)
                    if (v.isNotEmpty()) names.add(v)
                }
            }
            FavoriteMatchers(tags, names)
        } catch (_: Exception) {
            FavoriteMatchers(emptySet(), emptySet())
        }
    }

    private fun fetchWidgetMatches(favorites: FavoriteMatchers): List<WidgetMatchItem> {
        var conn: HttpURLConnection? = null
        return try {
            val url = URL(MATCHES_API_URL)
            conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 5000
                readTimeout = 5000
                setRequestProperty("Accept", "application/json")
            }
            if (conn.responseCode !in 200..299) return emptyList()

            val body = BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() }
            val root = JSONObject(body)
            val arr = root.optJSONArray("matches") ?: return emptyList()

            val favList = mutableListOf<JSONObject>()
            val otherList = mutableListOf<JSONObject>()

            for (i in 0 until arr.length()) {
                val item = arr.optJSONObject(i) ?: continue
                val homeOrg = item.optJSONObject("home_roster")?.optJSONObject("organization")
                val awayOrg = item.optJSONObject("away_roster")?.optJSONObject("organization")
                val homeTag = homeOrg?.optString("short_tag", "")?.trim()?.lowercase(Locale.US) ?: ""
                val awayTag = awayOrg?.optString("short_tag", "")?.trim()?.lowercase(Locale.US) ?: ""
                val homeName = homeOrg?.optString("full_name", "")?.trim()?.lowercase(Locale.US) ?: ""
                val awayName = awayOrg?.optString("full_name", "")?.trim()?.lowercase(Locale.US) ?: ""

                val isFav = (homeTag.isNotEmpty() && favorites.tags.contains(homeTag)) ||
                    (awayTag.isNotEmpty() && favorites.tags.contains(awayTag)) ||
                    (homeName.isNotEmpty() && favorites.names.contains(homeName)) ||
                    (awayName.isNotEmpty() && favorites.names.contains(awayName))

                if (isFav) {
                    favList.add(item)
                } else {
                    otherList.add(item)
                }
            }

            // Show ALL favorite team matches (up to 6 for Android Binder safety) + fill to minimum 3 matches
            val selected = mutableListOf<Pair<JSONObject, Boolean>>()
            for (fav in favList.take(6)) {
                selected.add(fav to true)
            }
            if (selected.size < 3) {
                val needed = 3 - selected.size
                for (other in otherList.take(needed)) {
                    selected.add(other to false)
                }
            }

            selected.map { (m, isFav) -> parseMatchRow(m, isFav) }
        } catch (_: Exception) {
            emptyList()
        } finally {
            conn?.disconnect()
        }
    }

    private fun parseMatchRow(m: JSONObject, isFav: Boolean): WidgetMatchItem {
        val status = m.optString("match_status", "scheduled")
        val isLive = status == "live"
        val gameName = m.optJSONObject("game")?.optString("full_name", "Esports") ?: "Esports"
        val homeOrg = m.optJSONObject("home_roster")?.optJSONObject("organization")
        val awayOrg = m.optJSONObject("away_roster")?.optJSONObject("organization")

        val homeName = homeOrg?.optString("short_tag", "")?.takeIf { it.isNotBlank() && it.length <= 6 }
            ?: homeOrg?.optString("full_name", "Equipo A") ?: "Equipo A"
        val awayName = awayOrg?.optString("short_tag", "")?.takeIf { it.isNotBlank() && it.length <= 6 }
            ?: awayOrg?.optString("full_name", "Equipo B") ?: "Equipo B"

        val homeFull = homeOrg?.optString("full_name", homeName) ?: homeName
        val awayFull = awayOrg?.optString("full_name", awayName) ?: awayName
        val displayHome = if (homeFull.length <= 12) homeFull else homeName
        val displayAway = if (awayFull.length <= 12) awayFull else awayName

        val homeScore = m.optInt("home_roster_score", 0)
        val awayScore = m.optInt("away_roster_score", 0)
        val startIso = m.optString("scheduled_start_timestamp", "")
        val localTime = formatIsoToLocalTime(startIso)

        val center = when {
            isLive || status == "completed" -> "$homeScore : $awayScore"
            localTime.isNotEmpty() -> localTime
            else -> "VS"
        }

        val statusLabel = when (status) {
            "live" -> "● EN VIVO"
            "completed" -> "FINAL"
            else -> "PRÓXIMO"
        }
        val favPrefix = if (isFav) "★ " else ""
        val metaLine = "$favPrefix$gameName · $statusLabel"

        val homeLogoUrl = resolveLogoUrl(homeOrg?.optString("logo_image_address", ""))
        val awayLogoUrl = resolveLogoUrl(awayOrg?.optString("logo_image_address", ""))

        return WidgetMatchItem(
            gameName = gameName,
            status = status,
            isLive = isLive,
            isFavorite = isFav,
            homeName = displayHome,
            awayName = displayAway,
            homeLogo = fetchScaledLogo(homeLogoUrl),
            awayLogo = fetchScaledLogo(awayLogoUrl),
            centerText = center,
            metaLine = metaLine
        )
    }

    private fun resolveLogoUrl(raw: String?): String? {
        if (raw.isNullOrBlank() || raw == "null") return null
        if (raw.lowercase(Locale.US).endsWith(".svg")) return null
        return if (raw.startsWith("/")) "$API_ORIGIN$raw" else raw
    }

    private fun fetchScaledLogo(urlStr: String?): Bitmap? {
        if (urlStr.isNullOrBlank()) return null
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 1800
                readTimeout = 1800
            }
            if (conn.responseCode !in 200..299) return null
            val rawBmp = BitmapFactory.decodeStream(conn.inputStream) ?: return null
            val scaled = Bitmap.createScaledBitmap(rawBmp, 64, 64, true)
            if (scaled != rawBmp) rawBmp.recycle()
            scaled
        } catch (_: Exception) {
            null
        } finally {
            conn?.disconnect()
        }
    }

    private fun formatIsoToLocalTime(iso: String): String {
        if (iso.isBlank()) return ""
        return try {
            val clean = iso.replace("Z", "+0000")
            val parser = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ssZ", Locale.US).apply {
                timeZone = TimeZone.getTimeZone("UTC")
            }
            val parsed = parser.parse(clean) ?: return ""
            SimpleDateFormat("HH:mm", Locale.getDefault()).format(parsed)
        } catch (_: Exception) {
            ""
        }
    }

    private fun buildRemoteViews(context: Context, matches: List<WidgetMatchItem>): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.gaminghub_match_widget)
        views.removeAllViews(R.id.widget_matches_container)

        val liveCount = matches.count { it.isLive }
        val favCount = matches.count { it.isFavorite }

        views.setTextViewText(
            R.id.widget_header_title,
            if (favCount > 0) "GAMINGHUB · FAVORITOS ($favCount)" else "GAMINGHUB · PARTIDOS"
        )
        views.setTextViewText(
            R.id.widget_live_pill,
            if (liveCount > 0) "● $liveCount EN VIVO" else "HOY"
        )
        views.setTextColor(
            R.id.widget_live_pill,
            if (liveCount > 0) Color.parseColor("#FF3B30") else Color.parseColor("#FF5500")
        )

        if (matches.isEmpty()) {
            views.setViewVisibility(R.id.widget_empty_text, View.VISIBLE)
            views.setTextViewText(R.id.widget_empty_text, "Toca para ver los partidos de hoy")
        } else {
            views.setViewVisibility(R.id.widget_empty_text, View.GONE)
            for (item in matches) {
                val row = RemoteViews(context.packageName, R.layout.gaminghub_widget_row)
                row.setTextViewText(R.id.row_home_name, item.homeName)
                row.setTextViewText(R.id.row_away_name, item.awayName)
                row.setTextViewText(R.id.row_center_score, item.centerText)
                row.setTextColor(
                    R.id.row_center_score,
                    when {
                        item.isLive -> Color.parseColor("#FF3B30")
                        item.status == "completed" -> Color.parseColor("#E5E7EB")
                        else -> Color.parseColor("#FF5500")
                    }
                )
                row.setTextViewText(R.id.row_meta_line, item.metaLine)
                row.setTextColor(
                    R.id.row_meta_line,
                    if (item.isFavorite) Color.parseColor("#FF8547") else Color.parseColor("#7A8291")
                )

                if (item.homeLogo != null) {
                    row.setImageViewBitmap(R.id.row_home_logo, item.homeLogo)
                } else {
                    row.setImageViewResource(R.id.row_home_logo, R.drawable.gaminghub_widget_logo_fallback)
                }

                if (item.awayLogo != null) {
                    row.setImageViewBitmap(R.id.row_away_logo, item.awayLogo)
                } else {
                    row.setImageViewResource(R.id.row_away_logo, R.drawable.gaminghub_widget_logo_fallback)
                }

                views.addView(R.id.widget_matches_container, row)
            }
        }

        val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
        if (launchIntent != null) {
            val launchPending = PendingIntent.getActivity(
                context,
                0,
                launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_root, launchPending)
        }

        val refreshIntent = Intent(context, GamingHubWidgetProvider::class.java).apply {
            action = ACTION_REFRESH
        }
        val refreshPending = PendingIntent.getBroadcast(
            context,
            1,
            refreshIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        views.setOnClickPendingIntent(R.id.widget_refresh_btn, refreshPending)

        return views
    }
}
