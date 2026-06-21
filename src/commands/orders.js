const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('orders')
    .setDescription('View your order history'),

  async execute(interaction) {
    const orders = db.prepare(`
      SELECT orders.*, products.name as product_name
      FROM orders
      JOIN products ON orders.product_id = products.id
      WHERE orders.user_id = ? AND orders.guild_id = ?
      ORDER BY orders.timestamp DESC
      LIMIT 10
    `).all(interaction.user.id, interaction.guildId);

    if (orders.length === 0) {
      return interaction.reply({ content: 'You have no orders yet.', ephemeral: true });
    }

    const statusEmoji = { pending: 'Pending', approved: 'Approved', denied: 'Denied', cancelled: 'Cancelled' };

    const embed = new EmbedBuilder()
      .setTitle('Your Orders')
      .setColor(0x5865F2)
      .setDescription(orders.map(o =>
        `**#${o.id}** — ${o.product_name} — ${statusEmoji[o.status] ?? o.status}\n<t:${Math.floor(o.timestamp / 1000)}:R>`
      ).join('\n\n'));

    return interaction.reply({ embeds: [embed], ephemeral: true });
  }
};
