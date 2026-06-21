const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('shop')
    .setDescription('Browse available products'),

  async execute(interaction) {
    const products = db.prepare(
      'SELECT * FROM products WHERE guild_id = ? AND stock_count > 0'
    ).all(interaction.guildId);

    if (products.length === 0) {
      return interaction.reply({ content: 'No products available right now.', ephemeral: true });
    }

    const embed = new EmbedBuilder()
      .setTitle('🛒 Shop')
      .setColor(0x5865F2)
      .setDescription(products.map(p =>
        `**[ID: ${p.id}] ${p.name}** — ${p.price}\n${p.description}\nStock: ${p.stock_count}`
      ).join('\n\n'));

    await interaction.reply({ embeds: [embed] });
  }
};
