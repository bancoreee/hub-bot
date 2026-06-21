const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../../database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('order')
    .setDescription('View all orders')
    .addSubcommand(sub => sub
      .setName('all')
      .setDescription('View all orders')
      .addStringOption(o => o
        .setName('status')
        .setDescription('Filter by status')
        .setRequired(false)
        .addChoices(
          { name: 'Pending', value: 'pending' },
          { name: 'Approved', value: 'approved' },
          { name: 'Denied', value: 'denied' },
        )
      )
    ),

  async execute(interaction) {
    if (!interaction.member.roles.cache.has(process.env.ADMIN_ROLE_ID)) {
      return interaction.reply({ content: 'You need the admin role to use this command.', ephemeral: true });
    }

    const statusFilter = interaction.options.getString('status');

    const orders = statusFilter
      ? db.prepare(`
          SELECT orders.*, products.name as product_name
          FROM orders JOIN products ON orders.product_id = products.id
          WHERE orders.guild_id = ? AND orders.status = ?
          ORDER BY orders.timestamp DESC LIMIT 20
        `).all(interaction.guildId, statusFilter)
      : db.prepare(`
          SELECT orders.*, products.name as product_name
          FROM orders JOIN products ON orders.product_id = products.id
          WHERE orders.guild_id = ?
          ORDER BY orders.timestamp DESC LIMIT 20
        `).all(interaction.guildId);

    if (orders.length === 0) {
      return interaction.reply({ content: 'No orders found.', ephemeral: true });
    }

    const statusEmoji = { pending: 'Pending', approved: 'Approved', denied: 'Denied' };

    const embed = new EmbedBuilder()
      .setTitle(`Orders${statusFilter ? ` — ${statusFilter}` : ''}`)
      .setColor(0x5865F2)
      .setDescription(orders.map(o =>
        `**#${o.id}** ${statusEmoji[o.status]} <@${o.user_id}> — ${o.product_name} — <t:${Math.floor(o.timestamp / 1000)}:R>`
      ).join('\n'));

    return interaction.reply({ embeds: [embed], ephemeral: true });
  }
};
