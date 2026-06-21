const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('cancel')
    .setDescription('Cancel your pending order')
    .addIntegerOption(o => o.setName('order_id').setDescription('Order ID to cancel (see /orders)').setRequired(true)),

  async execute(interaction) {
    const orderId = interaction.options.getInteger('order_id');

    const order = db.prepare(
      "SELECT * FROM orders WHERE id = ? AND user_id = ? AND guild_id = ? AND status = 'pending'"
    ).get(orderId, interaction.user.id, interaction.guildId);

    if (!order) {
      return interaction.reply({ content: 'No pending order found with that ID.', ephemeral: true });
    }

    db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?").run(orderId);

    const product = db.prepare('SELECT name FROM products WHERE id = ?').get(order.product_id);

    return interaction.reply({ content: `Your order **#${orderId}** for **${product.name}** has been cancelled.`, ephemeral: true });
  }
};
