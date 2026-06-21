const { SlashCommandBuilder } = require('discord.js');
const db = require('../database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('redeem')
    .setDescription('Redeem a license key')
    .addStringOption(o => o.setName('key').setDescription('Your license key').setRequired(true)),

  async execute(interaction) {
    const keyValue = interaction.options.getString('key');

    const key = db.prepare("SELECT * FROM keys WHERE key_value = ? AND redeemed = 0").get(keyValue);
    if (!key) {
      return interaction.reply({ content: 'Invalid or already redeemed key.', ephemeral: true });
    }

    const product = db.prepare('SELECT * FROM products WHERE id = ? AND guild_id = ?').get(key.product_id, interaction.guildId);
    if (!product) {
      return interaction.reply({ content: 'Invalid or already redeemed key.', ephemeral: true });
    }

    db.prepare('UPDATE keys SET redeemed = 1, redeemed_by = ? WHERE id = ?').run(interaction.user.id, key.id);
    db.prepare('UPDATE products SET stock_count = stock_count - 1 WHERE id = ?').run(product.id);

    if (product.role_id) {
      try {
        await interaction.member.roles.add(product.role_id);
      } catch (e) {
        console.error('Failed to grant role:', e);
      }
    }

    return interaction.reply({ content: `Key redeemed for **${product.name}**!`, ephemeral: true });
  }
};
