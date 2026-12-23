package __WIDGET_PACKAGE__

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.widget.RemoteViews
import org.json.JSONObject
import java.io.BufferedReader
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
        private const val MATCHES_API_URL =
            "https://gaminghub-api.gaminghub-api.workers.dev/api/v1/esports/matches"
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
                val snapshot = fetchLiveMatchSnapshot()
                for (widgetId in appWidgetIds) {
                    val views = buildRemoteViews(context, snapshot)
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

    private data class WidgetMatchData(
        val gameHeader: String,
        val statusLabel: String,
        val isLive: Boolean,
        val homeTeam: String,
        val awayTeam: String,
        val centerText: String,
        val footerText: String
    )

    private fun fetchLiveMatchSnapshot(): WidgetMatchData {
        var conn: HttpURLConnection? = null
        return try {
            val url = URL(MATCHES_API_URL)
            conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 5000
                readTimeout = 5000
                setRequestProperty("Accept", "application/json")
            }
            if (conn.responseCode in 200..299) {
                val body = BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() }
                val root = JSONObject(body)
                val arr = root.optJSONArray("matches")
                if (arr != null && arr.length() > 0) {
                    val first = arr.getJSONObject(0)
                    val status = first.optString("match_status", "scheduled")
                    val isLive = status == "live"
                    val gameName = first.optJSONObject("game")?.optString("full_name", "Esports") ?: "Esports"
                    val tourney = first.optJSONObject("tournament")?.optString("tournament_name", "Torneo Oficial") ?: "Torneo Oficial"
                    val homeName = first.optJSONObject("home_roster")
                        ?.optJSONObject("organization")
                        ?.optString("full_name", "Equipo A") ?: "Equipo A"
                    val awayName = first.optJSONObject("away_roster")
                        ?.optJSONObject("organization")
                        ?.optString("full_name", "Equipo B") ?: "Equipo B"
                    val homeScore = first.optInt("home_roster_score", 0)
                    val awayScore = first.optInt("away_roster_score", 0)
                    val startIso = first.optString("scheduled_start_timestamp", "")
                    val shortTime = formatIsoToLocalTime(startIso)

                    val center = if (isLive || status == "completed") {
                        "$homeScore : $awayScore"
                    } else if (shortTime.isNotEmpty()) {
                        shortTime
                    } else {
                        "VS"
                    }

                    val statusLabel = when (status) {
                        "live" -> "● EN VIVO"
                        "completed" -> "FINAL"
                        else -> "PRÓXIMO"
                    }

                    WidgetMatchData(
                        gameHeader = "GAMINGHUB · $gameName",
                        statusLabel = statusLabel,
                        isLive = isLive,
                        homeTeam = homeName,
                        awayTeam = awayName,
                        centerText = center,
                        footerText = tourney
                    )
                } else {
                    fallbackData()
                }
            } else {
                fallbackData()
            }
        } catch (_: Exception) {
            fallbackData()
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

    private fun fallbackData(): WidgetMatchData = WidgetMatchData(
        gameHeader = "GAMINGHUB · ESPORTS",
        statusLabel = "HOY",
        isLive = false,
        homeTeam = "Partidos",
        awayTeam = "En Vivo",
        centerText = "VS",
        footerText = "Toca para abrir GamingHub"
    )

    private fun buildRemoteViews(context: Context, data: WidgetMatchData): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.gaminghub_match_widget)
        views.setTextViewText(R.id.widget_game_label, data.gameHeader)
        views.setTextViewText(R.id.widget_status_badge, data.statusLabel)
        views.setTextColor(
            R.id.widget_status_badge,
            if (data.isLive) Color.parseColor("#FF3B30") else Color.parseColor("#FF5500")
        )
        views.setTextViewText(R.id.widget_home_team, data.homeTeam)
        views.setTextViewText(R.id.widget_score_center, data.centerText)
        views.setTextViewText(R.id.widget_away_team, data.awayTeam)
        views.setTextViewText(R.id.widget_tournament_label, data.footerText)

        // Tap anywhere on widget -> launch GamingHub app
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

        // Tap refresh glyph -> refresh live match from Cloudflare API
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
