const { EmbedBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const db = require('./database');

module.exports = async function handleButton(interaction) {
  const [action, second] = interaction.customId.split('_');

  // ── Open Ticket ──────────────────────────────────────────────────────────
  if (action === 'openticket') {
    const existing = interaction.guild.channels.cache.find(
      c => c.name === `ticket-${interaction.user.username.toLowerCase().replace(/[^a-z0-9]/g, '')}` &&
           c.parentId === process.env.TICKET_CATEGORY_ID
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

    // Check if user has a pending order
    const order = db.prepare(
      "SELECT orders.*, products.name as product_name, products.price as product_price FROM orders JOIN products ON orders.product_id = products.id WHERE orders.user_id = ? AND orders.guild_id = ? AND orders.status = 'pending' ORDER BY orders.timestamp DESC LIMIT 1"
    ).get(interaction.user.id, interaction.guildId);

    const closeRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('closeticket_close')
        .setLabel('🔒 Close Ticket')
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('deleteticket_delete')
        .setLabel('🗑️ Delete Ticket')
        .setStyle(ButtonStyle.Danger)
    );

    if (order) {
      const orderRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`approve_${order.id}`)
          .setLabel('Approve Order')
          .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
          .setCustomId(`deny_${order.id}`)
          .setLabel('Deny Order')
          .setStyle(ButtonStyle.Danger),
      );

      await channel.send({
        content: `<@${interaction.user.id}> <@&${process.env.ADMIN_ROLE_ID}>`,
        embeds: [new EmbedBuilder()
          .setTitle('Order Ticket')
          .setColor(0xFEE75C)
          .setDescription(`<@${interaction.user.id}> has a pending order. Verify their payment below, then approve or deny.`)
          .addFields(
            { name: 'Product', value: order.product_name, inline: true },
            { name: 'Price', value: order.product_price, inline: true },
            { name: 'Order ID', value: `#${order.id}`, inline: true },
          )
          .setTimestamp()],
        components: [orderRow, closeRow]
      });
    } else {
      await channel.send({
        content: `<@${interaction.user.id}> <@&${process.env.ADMIN_ROLE_ID}>`,
        embeds: [new EmbedBuilder()
          .setTitle('Support Ticket')
          .setColor(0x5865F2)
          .setDescription('Describe your issue and an admin will assist you shortly.')
          .setTimestamp()],
        components: [closeRow]
      });
    }

    return interaction.reply({ content: `Ticket created: <#${channel.id}>`, ephemeral: true });
  }

  // ── Close Ticket (hide from client, keep for admins) ─────────────────────
  if (action === 'closeticket') {
    if (!interaction.member.roles.cache.has(process.env.ADMIN_ROLE_ID)) {
      return interaction.reply({ content: 'Only admins can close tickets.', ephemeral: true });
    }

    // Remove view permission from every non-role, non-guild overwrite (i.e. the ticket user)
    for (const [id, overwrite] of interaction.channel.permissionOverwrites.cache) {
      if (overwrite.type === 1) { // 1 = member overwrite
        await interaction.channel.permissionOverwrites.delete(id);
      }
    }

    const deleteRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('deleteticket_delete')
        .setLabel('🗑️ Delete Ticket')
        .setStyle(ButtonStyle.Danger)
    );

    await interaction.update({
      embeds: [new EmbedBuilder()
        .setTitle('🔒 Ticket Closed')
        .setColor(0x99AAB5)
        .setDescription('This ticket has been closed. Only admins can see it now.')
        .setTimestamp()],
      components: [deleteRow]
    });
    return;
  }

  // ── Delete Ticket (permanent) ─────────────────────────────────────────────
  if (action === 'deleteticket') {
    if (!interaction.member.roles.cache.has(process.env.ADMIN_ROLE_ID)) {
      return interaction.reply({ content: 'Only admins can delete tickets.', ephemeral: true });
    }
    await interaction.reply({ content: 'Deleting ticket...' });
    setTimeout(() => interaction.channel.delete().catch(console.error), 1500);
    return;
  }

  // ── Approve / Deny (admin only) ───────────────────────────────────────────
  if (!interaction.member.roles.cache.has(process.env.ADMIN_ROLE_ID)) {
    return interaction.reply({ content: 'Only admins can do this.', ephemeral: true });
  }

  const orderId = parseInt(second);
  const order = db.prepare("SELECT * FROM orders WHERE id = ? AND status = 'pending'").get(orderId);
  if (!order) {
    return interaction.reply({ content: 'Order not found or already processed.', ephemeral: true });
  }

  const product = db.prepare('SELECT * FROM products WHERE id = ? AND guild_id = ?').get(order.product_id, order.guild_id);
  const auditChannel = await interaction.client.channels.fetch(process.env.AUDIT_LOG_CHANNEL_ID);

  if (action === 'approve') {
    const key = db.prepare("SELECT * FROM keys WHERE product_id = ? AND redeemed = 0 LIMIT 1").get(order.product_id);
    if (!key) {
      return interaction.reply({ content: 'No keys available for this product. Add more with `/key add`.', ephemeral: true });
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

    await interaction.update({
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

    // Auto-close ticket after 5 seconds
    await interaction.channel.send('✅ Order approved! Key sent via DM. Closing ticket in 5 seconds...');
    setTimeout(() => interaction.channel.delete().catch(console.error), 5000);
    return;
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

    await interaction.update({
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

    await interaction.channel.send('❌ Order denied. Closing ticket in 5 seconds...');
    setTimeout(() => interaction.channel.delete().catch(console.error), 5000);
    return;
  }
};
