import { env } from '../../config/env.js';

export interface DiscordScrimChannelInfo {
  mode: 'discord_bot_live' | 'ready_for_bot_token';
  channel_id: string | null;
  channel_name: string;
  channel_url: string;
  lobby_code: string;
  auto_invited_captains: string[];
}

function slugifyChannelPart(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 14) || 'team';
}

export async function provisionDiscordScrimChannel(params: {
  scrimId: string;
  gameName: string;
  teamA: string;
  teamB: string;
  scheduledLabel: string;
  captains: string[];
}): Promise<DiscordScrimChannelInfo> {
  const shortCode = params.scrimId.slice(-4).replace(/[^a-z0-9]/gi, '7').toUpperCase();
  const channelName = `scrim-${slugifyChannelPart(params.teamA)}-vs-${slugifyChannelPart(params.teamB)}-${shortCode.toLowerCase()}`;
  const lobbyCode = `GH-${shortCode}-${Math.floor(100 + Math.random() * 899)}`;
  const fallbackInvite = env.DISCORD_INVITE_URL ?? 'https://discord.com/app';

  if (env.NODE_ENV !== 'test' && env.DISCORD_BOT_TOKEN && env.DISCORD_GUILD_ID) {
    try {
      const createRes = await fetch(
        `https://discord.com/api/v10/guilds/${env.DISCORD_GUILD_ID}/channels`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: channelName,
            type: 0, // GUILD_TEXT
            parent_id: env.DISCORD_SCRIMS_CATEGORY_ID ?? undefined,
            topic: `GamingHub Scrim · ${params.gameName} · ${params.teamA} vs ${params.teamB} · Lobby: ${lobbyCode}`,
          }),
        },
      );

      if (createRes.ok) {
        const created = (await createRes.json()) as { id: string; name: string };
        // Post welcome embed into the newly created Scrim channel
        await fetch(`https://discord.com/api/v10/channels/${created.id}/messages`, {
          method: 'POST',
          headers: {
            Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            embeds: [
              {
                title: `⚔️ Scrim Confirmada · ${params.gameName}`,
                description: `**${params.teamA}** vs **${params.teamB}**\nHorario: ${params.scheduledLabel}\nCódigo de sala: \`${lobbyCode}\``,
                color: 0xff5a36,
              },
            ],
          }),
        }).catch(() => {});

        return {
          mode: 'discord_bot_live',
          channel_id: created.id,
          channel_name: `#${created.name}`,
          channel_url: `https://discord.com/channels/${env.DISCORD_GUILD_ID}/${created.id}`,
          lobby_code: lobbyCode,
          auto_invited_captains: params.captains,
        };
      }
    } catch {
      // Gracefully fall back below
    }
  }

  return {
    mode: 'ready_for_bot_token',
    channel_id: null,
    channel_name: `#${channelName}`,
    channel_url: fallbackInvite,
    lobby_code: lobbyCode,
    auto_invited_captains: params.captains,
  };
}
