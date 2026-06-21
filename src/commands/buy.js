const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const db = require('../database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('buy')
    .setDescription('Purchase a product')
    .addIntegerOption(o => o.setName('product_id').setDescription('Product ID from /shop').setRequired(true)),

  async execute(interaction) {
    const productId = interaction.options.getInteger('product_id');
    const product = db.prepare(
      'SELECT * FROM products WHERE id = ? AND guild_id = ? AND stock_count > 0'
    ).get(productId, interaction.guildId);

    if (!product) {
      return interaction.reply({ content: 'Product not found or out of stock.', ephemeral: true });
    }

    const existing = db.prepare(
      "SELECT * FROM orders WHERE user_id = ? AND product_id = ? AND status = 'pending'"
    ).get(interaction.user.id, productId);
    if (existing) {
      return interaction.reply({ content: 'You already have a pending order for this product.', ephemeral: true });
    }

    const result = db.prepare(
      'INSERT INTO orders (guild_id, user_id, product_id, timestamp) VALUES (?, ?, ?, ?)'
    ).run(interaction.guildId, interaction.user.id, productId, Date.now());

    const orderId = result.lastInsertRowid;

    const embed = new EmbedBuilder()
      .setTitle('New Order')
      .setColor(0xFEE75C)
      .addFields(
        { name: 'Product', value: product.name, inline: true },
        { name: 'Price', value: product.price, inline: true },
        { name: 'Buyer', value: `<@${interaction.user.id}>`, inline: true },
        { name: 'Order ID', value: `#${orderId}`, inline: true },
      )
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`approve_${orderId}`)
        .setLabel('Approve')
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`deny_${orderId}`)
        .setLabel('Deny')
        .setStyle(ButtonStyle.Danger),
    );

    const ordersChannel = await interaction.client.channels.fetch(process.env.ORDERS_CHANNEL_ID);
    await ordersChannel.send({ embeds: [embed], components: [row] });

    return interaction.reply({
      content: `Your order for **${product.name}** has been placed!\n\n**How to pay:**\n💳 PayPal — \`your-email@gmail.com\`\n🎮 Robux — buy the gamepass: \`https://www.roblox.com/game-pass/your-gamepass-link\`\n\nOnce you've paid, open a ticket in <#${process.env.SUPPORT_CHANNEL_ID}> with proof and your Order ID: **#${orderId}**`,
      ephemeral: true
    });
  }
};
