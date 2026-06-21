const { SlashCommandBuilder } = require('discord.js');
const db = require('../../database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('product')
    .setDescription('Manage products')
    .addSubcommand(sub => sub
      .setName('add')
      .setDescription('Add a product')
      .addStringOption(o => o.setName('name').setDescription('Product name').setRequired(true))
      .addStringOption(o => o.setName('description').setDescription('Product description').setRequired(true))
      .addStringOption(o => o.setName('price').setDescription('Price e.g. $10 or R$3000').setRequired(true))
      .addRoleOption(o => o.setName('role').setDescription('Role to grant on purchase').setRequired(false))
    )
    .addSubcommand(sub => sub
      .setName('remove')
      .setDescription('Remove a product')
      .addIntegerOption(o => o.setName('id').setDescription('Product ID').setRequired(true))
    )
    .addSubcommand(sub => sub
      .setName('edit')
      .setDescription('Edit a product')
      .addIntegerOption(o => o.setName('id').setDescription('Product ID').setRequired(true))
      .addStringOption(o => o.setName('name').setDescription('New name').setRequired(false))
      .addStringOption(o => o.setName('description').setDescription('New description').setRequired(false))
      .addStringOption(o => o.setName('price').setDescription('New price').setRequired(false))
    ),

  async execute(interaction) {
    if (!interaction.member.roles.cache.has(process.env.ADMIN_ROLE_ID)) {
      return interaction.reply({ content: 'You need the admin role to use this command.', ephemeral: true });
    }

    const sub = interaction.options.getSubcommand();

    if (sub === 'add') {
      const name = interaction.options.getString('name');
      const description = interaction.options.getString('description');
      const price = interaction.options.getString('price');
      const role = interaction.options.getRole('role');

      const result = db.prepare(
        'INSERT INTO products (guild_id, name, description, price, role_id) VALUES (?, ?, ?, ?, ?)'
      ).run(interaction.guildId, name, description, price, role?.id ?? null);

      return interaction.reply({ content: `Product **${name}** added (ID: ${result.lastInsertRowid}).`, ephemeral: true });
    }

    if (sub === 'remove') {
      const id = interaction.options.getInteger('id');
      const product = db.prepare('SELECT * FROM products WHERE id = ? AND guild_id = ?').get(id, interaction.guildId);
      if (!product) return interaction.reply({ content: 'Product not found.', ephemeral: true });
      db.prepare('DELETE FROM products WHERE id = ? AND guild_id = ?').run(id, interaction.guildId);
      return interaction.reply({ content: `Product **${product.name}** removed.`, ephemeral: true });
    }

    if (sub === 'edit') {
      const id = interaction.options.getInteger('id');
      const product = db.prepare('SELECT * FROM products WHERE id = ? AND guild_id = ?').get(id, interaction.guildId);
      if (!product) return interaction.reply({ content: 'Product not found.', ephemeral: true });

      const name = interaction.options.getString('name') ?? product.name;
      const description = interaction.options.getString('description') ?? product.description;
      const price = interaction.options.getString('price') ?? product.price;

      db.prepare('UPDATE products SET name = ?, description = ?, price = ? WHERE id = ?').run(name, description, price, id);
      return interaction.reply({ content: `Product **${name}** updated.`, ephemeral: true });
    }
  }
};
