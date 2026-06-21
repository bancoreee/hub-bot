require('dotenv').config();
const { REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');

const commands = [];
const commandFolders = [
  path.join(__dirname, 'commands'),
  path.join(__dirname, 'commands', 'admin'),
];

for (const folder of commandFolders) {
  const files = fs.readdirSync(folder).filter(f => f.endsWith('.js'));
  for (const file of files) {
    const command = require(path.join(folder, file));
    if (command.data) commands.push(command.data.toJSON());
  }
}

const rest = new REST().setToken(process.env.DISCORD_TOKEN);

(async () => {
  console.log(`Registering ${commands.length} commands...`);
  await rest.put(
    Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID),
    { body: commands }
  );
  console.log('Commands registered.');
})();
