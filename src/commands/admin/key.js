const { SlashCommandBuilder } = require('discord.js');
const db = require('../../database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('key')
    .setDescription('Manage license keys')
    .addSubcommand(sub => sub
      .setName('add')
      .setDescription('Add a license key to a product')
      .addIntegerOption(o => o.setName('product_id').setDescription('Product ID').setRequired(true))
      .addStringOption(o => o.setName('key').setDescription('The key or link to deliver').setRequired(true))
    ),

  async execute(interaction) {
    if (!interaction.member.roles.cache.has(process.env.ADMIN_ROLE_ID)) {
      return interaction.reply({ content: 'You need the admin role to use this command.', ephemeral: true });
    }

    const productId = interaction.options.getInteger('product_id');
    const keyValue = interaction.options.getString('key');

    const product = db.prepare('SELECT * FROM products WHERE id = ? AND guild_id = ?').get(productId, interaction.guildId);
    if (!product) return interaction.reply({ content: 'Product not found.', ephemeral: true });

    db.prepare('INSERT INTO keys (product_id, key_value, redeemed) VALUES (?, ?, 0)').run(productId, keyValue);
    db.prepare('UPDATE products SET stock_count = stock_count + 1 WHERE id = ?').run(productId);

    const updated = db.prepare('SELECT stock_count FROM products WHERE id = ?').get(productId);
    return interaction.reply({ content: `Key added to **${product.name}**. Stock is now ${updated.stock_count}.`, ephemeral: true });
  }
};
