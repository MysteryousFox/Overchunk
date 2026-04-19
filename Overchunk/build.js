/**
 * build.js — обходит проблему с версией Windows SDK
 * Запуск: node build.js
 *
 * Проблема: VS BuildTools 17.14 требует SDK 10.0.26100.0 в своих targets,
 * и это не перебивается через vcxproj. Решение — вызвать MSBuild напрямую
 * с явным параметром /p:WindowsTargetPlatformVersion=...
 */

const { execSync, execFileSync } = require('child_process');
const fs   = require('fs');
const path = require('path');

// ─── Конфиг ───────────────────────────────────────────────────────────────────

// Автоматически найдём установленный SDK
function findInstalledSDK() {
  const base = 'C:\\Program Files (x86)\\Windows Kits\\10\\Lib';
  if (!fs.existsSync(base)) return null;
  const versions = fs.readdirSync(base)
    .filter(d => /^\d+\.\d+\.\d+\.\d+$/.test(d))
    .sort()
    .reverse();
  return versions[0] || null;
}

const REAL_SDK = '10.0.22621.0';
if (!REAL_SDK) {
  console.error('❌ Windows SDK не найден в C:\\Program Files (x86)\\Windows Kits\\10\\Lib');
  console.error('   Установи Windows 11 SDK через Visual Studio Installer');
  process.exit(1);
}
console.log(`\n🔍 Найден SDK: ${REAL_SDK}`);

// Путь к MSBuild
function findMSBuild() {
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft Visual Studio\\2022\\BuildTools\\MSBuild\\Current\\Bin\\MSBuild.exe',
    'C:\\Program Files\\Microsoft Visual Studio\\2022\\BuildTools\\MSBuild\\Current\\Bin\\MSBuild.exe',
    'C:\\Program Files (x86)\\Microsoft Visual Studio\\2022\\Community\\MSBuild\\Current\\Bin\\MSBuild.exe',
    'C:\\Program Files\\Microsoft Visual Studio\\2022\\Community\\MSBuild\\Current\\Bin\\MSBuild.exe',
  ];
  return candidates.find(p => fs.existsSync(p)) || null;
}

const MSBUILD = findMSBuild();
if (!MSBUILD) {
  console.error('❌ MSBuild не найден. Установи Visual Studio Build Tools 2022.');
  process.exit(1);
}
console.log(`🔍 Найден MSBuild: ${MSBUILD}`);

const NODEGYP = path.join(__dirname, 'node_modules', '.bin', 'node-gyp');
const SLN     = path.join(__dirname, 'build', 'binding.sln');

function run(cmd) {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { stdio: 'inherit' });
}

// ─── Шаг 1: configure ─────────────────────────────────────────────────────────
run(`"${NODEGYP}" configure`);

if (!fs.existsSync(SLN)) {
  console.error('❌ binding.sln не найден после configure');
  process.exit(1);
}

// ─── Шаг 2: MSBuild напрямую с нужным SDK ─────────────────────────────────────
const msbuildArgs = [
  SLN,
  '/clp:Verbosity=minimal',
  '/nologo',
  '/p:Configuration=Release',
  '/p:Platform=x64',
  `/p:WindowsTargetPlatformVersion=${REAL_SDK}`,
  `/p:WindowsSdkDir=C:\\Program Files (x86)\\Windows Kits\\10\\`,
];

console.log(`\n> MSBuild с SDK ${REAL_SDK}`);
console.log('>', [MSBUILD, ...msbuildArgs].join(' '));

try {
  execFileSync(MSBUILD, msbuildArgs, { stdio: 'inherit' });
} catch (e) {
  console.error('\n❌ Сборка не удалась. Полный лог выше.');
  process.exit(1);
}

// ─── Готово ───────────────────────────────────────────────────────────────────
const addon = path.join(__dirname, 'build', 'Release', 'cubiomes_addon.node');
if (fs.existsSync(addon)) {
  console.log('\n🎉 Готово! Аддон собран:', addon);
  console.log('   Запускай: node server.js');
} else {
  console.error('\n❌ Аддон не появился в build/Release/');
}