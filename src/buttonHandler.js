const { EmbedBuilder } = require('discord.js');
const db = require('./database');

module.exports = async function handleButton(interaction) {
  if (!interaction.member.roles.cache.has(process.env.ADMIN_ROLE_ID)) {
    return interaction.reply({ content: 'Only admins can do this.', ephemeral: true });
  }

  const [action, orderIdStr] = interaction.customId.split('_');
  const orderId = parseInt(orderIdStr);

  const order = db.prepare("SELECT * FROM orders WHERE id = ? AND status = 'pending'").get(orderId);
  if (!order) {
    return interaction.reply({ content: 'Order not found or already processed.', ephemeral: true });
  }

  const product = db.prepare('SELECT * FROM products WHERE id = ? AND guild_id = ?').get(order.product_id, order.guild_id);
  const auditChannel = await interaction.client.channels.fetch(process.env.AUDIT_LOG_CHANNEL_ID);

  if (action === 'approve') {
    const key = db.prepare("SELECT * FROM keys WHERE product_id = ? AND redeemed = 0 LIMIT 1").get(order.product_id);
    if (!key) {
      return interaction.reply({ content: 'No keys available for this product. Add more with /key add.', ephemeral: true });
    }

    db.prepare('UPDATE keys SET redeemed = 1, redeemed_by = ? WHERE id = ?').run(order.user_id, key.id);
    db.prepare("UPDATE orders SET status = 'approved', key_id = ? WHERE id = ?").run(key.id, orderId);
    db.prepare('UPDATE products SET stock_count = stock_count - 1 WHERE id = ?').run(order.product_id);

    if (product.role_id) {
      try {
        const member = await interaction.guild.members.fetch(order.user_id);
        await member.roles.add(product.role_id);
      } catch (e) {
        console.error('Failed to grant role:', e);
      }
    }

    try {
      const user = await interaction.client.users.fetch(order.user_id);
      await user.send(`Your order for **${product.name}** was approved!\n\nYour key: \`${key.key_value}\``);
    } catch (e) {
      console.error('Could not DM user:', e);
    }

    await auditChannel.send({
      embeds: [new EmbedBuilder()
        .setTitle('Order Approved')
        .setColor(0x57F287)
        .addFields(
          { name: 'Order', value: `#${orderId}`, inline: true },
          { name: 'Product', value: product.name, inline: true },
          { name: 'Buyer', value: `<@${order.user_id}>`, inline: true },
          { name: 'Admin', value: `<@${interaction.user.id}>`, inline: true },
        )
        .setTimestamp()]
    });

    return interaction.update({
      embeds: [new EmbedBuilder()
        .setTitle('Order Approved')
        .setColor(0x57F287)
        .addFields(
          { name: 'Product', value: product.name, inline: true },
          { name: 'Buyer', value: `<@${order.user_id}>`, inline: true },
          { name: 'Approved by', value: `<@${interaction.user.id}>`, inline: true },
        )
        .setTimestamp()],
      components: []
    });
  }

  if (action === 'deny') {
    db.prepare("UPDATE orders SET status = 'denied' WHERE id = ?").run(orderId);

    try {
      const user = await interaction.client.users.fetch(order.user_id);
      await user.send(`Your order for **${product.name}** was denied.`);
    } catch (e) {
      console.error('Could not DM user:', e);
    }

    await auditChannel.send({
      embeds: [new EmbedBuilder()
        .setTitle('Order Denied')
        .setColor(0xED4245)
        .addFields(
          { name: 'Order', value: `#${orderId}`, inline: true },
          { name: 'Product', value: product.name, inline: true },
          { name: 'Buyer', value: `<@${order.user_id}>`, inline: true },
          { name: 'Admin', value: `<@${interaction.user.id}>`, inline: true },
        )
        .setTimestamp()]
    });

    return interaction.update({
      embeds: [new EmbedBuilder()
        .setTitle('Order Denied')
        .setColor(0xED4245)
        .addFields(
          { name: 'Product', value: product.name, inline: true },
          { name: 'Buyer', value: `<@${order.user_id}>`, inline: true },
          { name: 'Denied by', value: `<@${interaction.user.id}>`, inline: true },
        )
        .setTimestamp()],
      components: []
    });
  }
};
