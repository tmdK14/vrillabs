const { Client, GatewayIntentBits } = require('discord.js');

let discordClient = null;
let ready         = false;

/**
 * Initialise the Discord client and log in.
 * Call once at startup (app.js).
 */
async function initDiscord() {
  if (discordClient) return;

  discordClient = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
  });

  discordClient.once('ready', () => {
    ready = true;
    console.log(`[Discord] Logged in as ${discordClient.user.tag}`);
  });

  await discordClient.login(process.env.DISCORD_BOT_TOKEN);

  // Wait for the ready event (max 10 s)
  if (!ready) {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Discord login timed out')), 10_000);
      discordClient.once('ready', () => {
        clearTimeout(timeout);
        resolve();
      });
    });
  }
}

/**
 * Assign the configured role to a Discord guild member.
 * @param {string} discordUserId  18-digit Discord user ID (snowflake)
 */
async function assignRole(discordUserId) {
  if (!ready) {
    throw new Error('Discord client is not ready');
  }

  const guildId  = process.env.DISCORD_GUILD_ID;
  const roleId   = process.env.DISCORD_ROLE_ID;

  if (!guildId || !roleId) {
    throw new Error('DISCORD_GUILD_ID or DISCORD_ROLE_ID is not configured');
  }

  const guild = await discordClient.guilds.fetch(guildId);
  if (!guild) throw new Error(`Guild ${guildId} not found`);

  const member = await guild.members.fetch(discordUserId);
  if (!member) throw new Error(`Member ${discordUserId} not found in guild`);

  await member.roles.add(roleId);
  console.log(`[Discord] Role ${roleId} assigned to user ${discordUserId}`);
}

module.exports = { initDiscord, assignRole };
