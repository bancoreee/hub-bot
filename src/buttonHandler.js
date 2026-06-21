const { EmbedBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const db = require('./database');

module.exports = async function handleButton(interaction) {
  const [action, orderIdStr] = interaction.customId.split('_');

  if (action === 'openticket') {
    const existing = interaction.guild.channels.cache.find(
      c => c.name === `ticket-${interaction.user.username.toLowerCase().replace(/[^a-z0-9]/g, '')}` && c.parentId === process.env.TICKET_CATEGORY_ID
    );
    if (existing) {
      return interaction.reply({ content: `You already have an open ticket: <#${existing.id}>`, ephemeral: true });
    }

    const channel = await interaction.guild.channels.create({
      name: `ticket-${interaction.user.username.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
      parent: process.env.TICKET_CATEGORY_ID,
      permissionOverwrites: [
        { id: interaction.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
        { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
        { id: process.env.ADMIN_ROLE_ID, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
      ],
    });

    const closeRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('closeticket_close')
        .setLabel('Close Ticket')
        .setStyle(ButtonStyle.Danger)
    );

    await channel.send({
      content: `<@${interaction.user.id}> <@&${process.env.ADMIN_ROLE_ID}> — Ticket opened!`,
      embeds: [new EmbedBuilder()
        .setTitle('Support Ticket')
        .setColor(0x5865F2)
        .setDescription('Describe your issue or paste your payment proof here. An admin will assist you shortly.')
        .setTimestamp()],
      components: [closeRow]
    });

    return interaction.reply({ content: `Ticket created: <#${channel.id}>`, ephemeral: true });
  }

  if (action === 'closeticket') {
    if (!interaction.member.roles.cache.has(process.env.ADMIN_ROLE_ID)) {
      return interaction.reply({ content: 'Only admins can close tickets.', ephemeral: true });
    }
    await interaction.reply({ content: 'Closing ticket in 3 seconds...' });
    setTimeout(() => interaction.channel.delete().catch(console.error), 3000);
    return;
  }

  if (!interaction.member.roles.cache.has(process.env.ADMIN_ROLE_ID)) {
    return interaction.reply({ content: 'Only admins can do this.', ephemeral: true });
  }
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
