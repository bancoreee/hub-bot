const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../../database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('stock')
    .setDescription('Check remaining keys for a product')
    .addIntegerOption(o => o.setName('product_id').setDescription('Product ID').setRequired(true)),

  async execute(interaction) {
    if (!interaction.member.roles.cache.has(process.env.ADMIN_ROLE_ID)) {
      return interaction.reply({ content: 'You need the admin role to use this command.', ephemeral: true });
    }

    const productId = interaction.options.getInteger('product_id');
    const product = db.prepare('SELECT * FROM products WHERE id = ? AND guild_id = ?').get(productId, interaction.guildId);
    if (!product) return interaction.reply({ content: 'Product not found.', ephemeral: true });

    const available = db.prepare("SELECT COUNT(*) as count FROM keys WHERE product_id = ? AND redeemed = 0").get(productId);

    return interaction.reply({
      embeds: [new EmbedBuilder()
        .setTitle(`Stock — ${product.name}`)
        .setColor(0x5865F2)
        .addFields(
          { name: 'Available Keys', value: `${available.count}`, inline: true },
          { name: 'Stock Count', value: `${product.stock_count}`, inline: true },
          { name: 'Price', value: product.price, inline: true },
        )],
      ephemeral: true
    });
  }
};
