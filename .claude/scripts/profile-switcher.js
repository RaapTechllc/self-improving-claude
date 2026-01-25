#!/usr/bin/env node
/**
 * MCP Profile Switcher
 *
 * Interactive TUI for switching between MCP profiles.
 * Helps beginners manage context budget by enabling/disabling MCPs.
 *
 * Usage:
 *   node profile-switcher.js                    # Interactive menu
 *   node profile-switcher.js --profile learner  # Apply specific profile
 *   node profile-switcher.js --list             # List available profiles
 *   node profile-switcher.js --current          # Show current profile
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const PROFILES_DIR = path.join(__dirname, '../profiles');
const MCP_CONFIG_PATH = path.join(__dirname, '../.mcp.json');
const ACTIVE_PROFILE_PATH = path.join(__dirname, '../state/active-profile.txt');

// ANSI color codes for TUI
const colors = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
  red: '\x1b[31m',
  white: '\x1b[37m',
  bgBlue: '\x1b[44m',
  bgGreen: '\x1b[42m'
};

function loadProfiles() {
  if (!fs.existsSync(PROFILES_DIR)) {
    console.error(`${colors.red}Error: Profiles directory not found at ${PROFILES_DIR}${colors.reset}`);
    process.exit(1);
  }

  const profiles = [];
  const files = fs.readdirSync(PROFILES_DIR).filter(f => f.endsWith('.json'));

  for (const file of files) {
    try {
      const content = fs.readFileSync(path.join(PROFILES_DIR, file), 'utf8');
      const profile = JSON.parse(content);
      profile._filename = file.replace('.json', '');
      profiles.push(profile);
    } catch (err) {
      console.warn(`${colors.yellow}Warning: Could not load ${file}: ${err.message}${colors.reset}`);
    }
  }

  return profiles;
}

function getCurrentProfile() {
  if (fs.existsSync(ACTIVE_PROFILE_PATH)) {
    return fs.readFileSync(ACTIVE_PROFILE_PATH, 'utf8').trim();
  }
  return null;
}

function showHeader() {
  console.log('');
  console.log(`${colors.bgBlue}${colors.white}${colors.bold}                                          ${colors.reset}`);
  console.log(`${colors.bgBlue}${colors.white}${colors.bold}    Claude Code Profile Switcher          ${colors.reset}`);
  console.log(`${colors.bgBlue}${colors.white}${colors.bold}                                          ${colors.reset}`);
  console.log('');
  console.log(`${colors.dim}Manage MCP servers to optimize context budget${colors.reset}`);
  console.log('');
}

function showProfileList(profiles, currentProfile) {
  console.log(`${colors.bold}Available Profiles:${colors.reset}\n`);

  profiles.forEach((profile, index) => {
    const isCurrent = profile._filename === currentProfile;
    const marker = isCurrent ? `${colors.green}*${colors.reset}` : ' ';
    const currentLabel = isCurrent ? ` ${colors.green}(active)${colors.reset}` : '';

    console.log(`  ${marker} ${colors.bold}[${index + 1}]${colors.reset} ${colors.cyan}${profile.name}${colors.reset}${currentLabel}`);
    console.log(`      ${colors.dim}${profile.description}${colors.reset}`);
    console.log(`      ${colors.yellow}Context: ${profile.contextBudget}${colors.reset}`);
    console.log('');
  });
}

function showProfileDetails(profile) {
  console.log(`\n${colors.bold}${colors.cyan}${profile.name}${colors.reset}`);
  console.log(`${colors.dim}${'─'.repeat(40)}${colors.reset}`);
  console.log(`${colors.white}${profile.description}${colors.reset}\n`);

  console.log(`${colors.bold}Context Budget:${colors.reset} ${colors.yellow}${profile.contextBudget}${colors.reset}\n`);

  if (profile.recommended && profile.recommended.length > 0) {
    console.log(`${colors.bold}Recommended for:${colors.reset}`);
    profile.recommended.forEach(rec => {
      console.log(`  ${colors.green}+${colors.reset} ${rec}`);
    });
    console.log('');
  }

  const mcpCount = Object.keys(profile.mcpServers || {}).length;
  if (mcpCount > 0) {
    console.log(`${colors.bold}Enabled MCPs (${mcpCount}):${colors.reset}`);
    Object.keys(profile.mcpServers).forEach(mcp => {
      console.log(`  ${colors.blue}*${colors.reset} ${mcp}`);
    });
  } else {
    console.log(`${colors.bold}MCPs:${colors.reset} ${colors.dim}None (maximum context)${colors.reset}`);
  }

  if (profile.disabledMcps && profile.disabledMcps.length > 0) {
    console.log(`\n${colors.bold}Disabled MCPs:${colors.reset}`);
    profile.disabledMcps.forEach(mcp => {
      console.log(`  ${colors.red}-${colors.reset} ${colors.dim}${mcp}${colors.reset}`);
    });
  }
  console.log('');
}

function applyProfile(profileName, profiles) {
  const profile = profiles.find(p => p._filename === profileName);

  if (!profile) {
    console.error(`${colors.red}Error: Profile "${profileName}" not found${colors.reset}`);
    console.log(`Available profiles: ${profiles.map(p => p._filename).join(', ')}`);
    process.exit(1);
  }

  // Ensure state directory exists
  const stateDir = path.dirname(ACTIVE_PROFILE_PATH);
  if (!fs.existsSync(stateDir)) {
    fs.mkdirSync(stateDir, { recursive: true });
  }

  // Write MCP configuration
  const mcpConfig = {
    mcpServers: profile.mcpServers || {}
  };

  fs.writeFileSync(MCP_CONFIG_PATH, JSON.stringify(mcpConfig, null, 2));

  // Save active profile
  fs.writeFileSync(ACTIVE_PROFILE_PATH, profileName);

  console.log(`\n${colors.bgGreen}${colors.white}${colors.bold} SUCCESS ${colors.reset}`);
  console.log(`\n${colors.green}Applied profile: ${colors.bold}${profile.name}${colors.reset}`);
  console.log(`${colors.dim}Context budget: ${profile.contextBudget}${colors.reset}`);

  const mcpCount = Object.keys(profile.mcpServers || {}).length;
  if (mcpCount === 0) {
    console.log(`${colors.dim}MCPs: None enabled (maximum context available)${colors.reset}`);
  } else {
    console.log(`${colors.dim}MCPs enabled: ${mcpCount}${colors.reset}`);
  }

  console.log(`\n${colors.yellow}Note: Restart Claude Code for changes to take effect.${colors.reset}\n`);
}

async function interactiveMenu(profiles) {
  const currentProfile = getCurrentProfile();

  showHeader();
  showProfileList(profiles, currentProfile);

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  const question = (prompt) => new Promise(resolve => rl.question(prompt, resolve));

  try {
    const answer = await question(`${colors.bold}Select profile [1-${profiles.length}] or 'q' to quit: ${colors.reset}`);

    if (answer.toLowerCase() === 'q') {
      console.log(`\n${colors.dim}Cancelled.${colors.reset}\n`);
      rl.close();
      return;
    }

    const selection = parseInt(answer, 10);
    if (isNaN(selection) || selection < 1 || selection > profiles.length) {
      console.log(`\n${colors.red}Invalid selection. Please enter 1-${profiles.length}${colors.reset}\n`);
      rl.close();
      return;
    }

    const selectedProfile = profiles[selection - 1];

    // Show profile details
    showProfileDetails(selectedProfile);

    const confirm = await question(`${colors.bold}Apply this profile? [Y/n]: ${colors.reset}`);

    if (confirm.toLowerCase() !== 'n') {
      applyProfile(selectedProfile._filename, profiles);
    } else {
      console.log(`\n${colors.dim}Cancelled.${colors.reset}\n`);
    }

    rl.close();
  } catch (err) {
    console.error(`\n${colors.red}Error: ${err.message}${colors.reset}`);
    rl.close();
    process.exit(1);
  }
}

function showHelp() {
  console.log(`
${colors.bold}MCP Profile Switcher${colors.reset}

${colors.dim}Manage MCP servers to optimize context budget for different workflows.${colors.reset}

${colors.bold}Usage:${colors.reset}
  node profile-switcher.js                     Interactive menu
  node profile-switcher.js --profile <name>    Apply specific profile
  node profile-switcher.js --list              List available profiles
  node profile-switcher.js --current           Show current profile
  node profile-switcher.js --help              Show this help

${colors.bold}Profiles:${colors.reset}
  ${colors.cyan}learner${colors.reset}    Zero MCPs, maximum 200k context for learning
  ${colors.cyan}web-dev${colors.reset}    Frontend tools: Playwright, React, Vercel
  ${colors.cyan}backend${colors.reset}    Backend tools: Database, Docker, APIs

${colors.bold}Examples:${colors.reset}
  # Switch to learner mode for maximum context
  node profile-switcher.js --profile learner

  # Switch to web development mode
  node profile-switcher.js --profile web-dev
`);
}

// Main
const args = process.argv.slice(2);
const profiles = loadProfiles();

if (args.includes('--help') || args.includes('-h')) {
  showHelp();
  process.exit(0);
}

if (args.includes('--list')) {
  showHeader();
  showProfileList(profiles, getCurrentProfile());
  process.exit(0);
}

if (args.includes('--current')) {
  const current = getCurrentProfile();
  if (current) {
    const profile = profiles.find(p => p._filename === current);
    if (profile) {
      console.log(`\n${colors.bold}Current profile: ${colors.cyan}${profile.name}${colors.reset}`);
      showProfileDetails(profile);
    } else {
      console.log(`\n${colors.yellow}Active profile "${current}" not found in profiles directory${colors.reset}\n`);
    }
  } else {
    console.log(`\n${colors.dim}No profile currently active. Using defaults.${colors.reset}\n`);
  }
  process.exit(0);
}

const profileIdx = args.indexOf('--profile');
if (profileIdx !== -1) {
  const profileName = args[profileIdx + 1];
  if (!profileName) {
    console.error(`${colors.red}Error: --profile requires a profile name${colors.reset}`);
    console.log(`Available: ${profiles.map(p => p._filename).join(', ')}`);
    process.exit(1);
  }
  applyProfile(profileName, profiles);
  process.exit(0);
}

// No arguments - run interactive menu
interactiveMenu(profiles).catch(err => {
  console.error(`${colors.red}Error: ${err.message}${colors.reset}`);
  process.exit(1);
});
