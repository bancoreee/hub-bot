const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ticket')
    .setDescription('Manage tickets')
    .addSubcommand(sub => sub
      .setName('setup')
      .setDescription('Post the open-ticket button in the support channel')
    ),

  async execute(interaction) {
    if (!interaction.member.roles.cache.has(process.env.ADMIN_ROLE_ID)) {
      return interaction.reply({ content: 'You need the admin role to use this command.', ephemeral: true });
    }

    const supportChannel = await interaction.client.channels.fetch(process.env.SUPPORT_CHANNEL_ID);

    const embed = new EmbedBuilder()
      .setTitle('🎫 Support & Payment')
      .setColor(0x5865F2)
      .setDescription(
        'Need help with an order or want to send payment proof?\n\nClick the button below to open a private ticket. An admin will assist you.'
      );

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('openticket_open')
        .setLabel('Open Ticket')
        .setStyle(ButtonStyle.Primary)
        .setEmoji('🎫')
    );

    await supportChannel.send({ embeds: [embed], components: [row] });
    return interaction.reply({ content: `Ticket panel posted in <#${supportChannel.id}>.`, ephemeral: true });
  }
};
