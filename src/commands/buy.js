const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('buy')
    .setDescription('Purchase a product')
    .addIntegerOption(o => o.setName('product_id').setDescription('Product ID from /shop').setRequired(true)),

  async execute(interaction) {
    const productId = interaction.options.getInteger('product_id');
    const product = db.prepare('SELECT * FROM products WHERE id = ? AND guild_id = ?').get(productId, interaction.guildId);

    if (!product) {
      return interaction.reply({ content: 'Product not found.', ephemeral: true });
    }

    // Check available keys (not stock_count) so product stays visible until key is actually consumed
    const availableKey = db.prepare("SELECT id FROM keys WHERE product_id = ? AND redeemed = 0 LIMIT 1").get(productId);
    if (!availableKey) {
      return interaction.reply({ content: 'This product is out of stock.', ephemeral: true });
    }

    const existing = db.prepare(
      "SELECT * FROM orders WHERE user_id = ? AND product_id = ? AND status = 'pending'"
    ).get(interaction.user.id, productId);
    if (existing) {
      return interaction.reply({ content: `You already have a pending order for this product (Order **#${existing.id}**). Use \`/cancel\` to cancel it.`, ephemeral: true });
    }

    const result = db.prepare(
      'INSERT INTO orders (guild_id, user_id, product_id, timestamp) VALUES (?, ?, ?, ?)'
    ).run(interaction.guildId, interaction.user.id, productId, Date.now());

    const orderId = result.lastInsertRowid;

    // Log to orders channel (no buttons — approval happens in ticket)
    const ordersChannel = await interaction.client.channels.fetch(process.env.ORDERS_CHANNEL_ID);
    await ordersChannel.send({
      embeds: [new EmbedBuilder()
        .setTitle('New Order')
        .setColor(0xFEE75C)
        .addFields(
          { name: 'Product', value: product.name, inline: true },
          { name: 'Price', value: product.price, inline: true },
          { name: 'Buyer', value: `<@${interaction.user.id}>`, inline: true },
          { name: 'Order ID', value: `#${orderId}`, inline: true },
        )
        .setTimestamp()]
    });

    const cryptoLines = [
      process.env.BTC_ADDRESS  && `₿ Bitcoin (BTC) — \`${process.env.BTC_ADDRESS}\``,
      process.env.ETH_ADDRESS  && `Ξ Ethereum (ETH) — \`${process.env.ETH_ADDRESS}\``,
      process.env.SOL_ADDRESS  && `◎ Solana (SOL) — \`${process.env.SOL_ADDRESS}\``,
      process.env.USDT_ADDRESS && `💵 USDT (TRC20) — \`${process.env.USDT_ADDRESS}\``,
      process.env.LTC_ADDRESS  && `Ł Litecoin (LTC) — \`${process.env.LTC_ADDRESS}\``,
      process.env.XRP_ADDRESS  && `✦ XRP — \`${process.env.XRP_ADDRESS}\``,
      process.env.BNB_ADDRESS  && `🔶 BNB — \`${process.env.BNB_ADDRESS}\``,
      process.env.DOGE_ADDRESS && `🐕 Dogecoin (DOGE) — \`${process.env.DOGE_ADDRESS}\``,
    ].filter(Boolean).join('\n');

    const gampassLine = product.gamepass_link
      ? `🎮 Robux — buy the gamepass: ${product.gamepass_link}`
      : `🎮 Robux — contact us in a ticket for the gamepass link`;

    return interaction.reply({
      content: [
        `Your order for **${product.name}** has been placed! (**Order ID: #${orderId}**)`,
        ``,
        `**How to pay:**`,
        `💳 PayPal — \`your-email@gmail.com\``,
        gampassLine,
        cryptoLines || null,
        ``,
        `Once paid, open a ticket in <#${process.env.SUPPORT_CHANNEL_ID}> and send your payment proof + Order ID **#${orderId}**.`,
        `Use \`/cancel\` if you want to cancel this order.`,
      ].filter(l => l !== null).join('\n'),
      ephemeral: true
    });
  }
};
