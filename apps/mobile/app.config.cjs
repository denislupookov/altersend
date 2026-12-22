const fs = require('fs')
const path = require('path')
const appJson = require('./app.json')

const IOS_FIREBASE_CONFIG = process.env.GOOGLE_SERVICES_PLIST ?? './GoogleService-Info.plist'
const ANDROID_FIREBASE_CONFIG = process.env.GOOGLE_SERVICES_JSON ?? './google-services.json'
const APPLE_TEAM_ID = 'XSN9V8JZ75'

const clone = (value) => JSON.parse(JSON.stringify(value))

const exists = (file) => fs.existsSync(path.resolve(__dirname, file))

function withPushNotifications(expo) {
  const hasIos = exists(IOS_FIREBASE_CONFIG)
  const hasAndroid = exists(ANDROID_FIREBASE_CONFIG)
  if (!hasIos && !hasAndroid) {
    if (process.env.EAS_BUILD) {
      throw new Error(
        'EAS build is missing GOOGLE_SERVICES_PLIST and GOOGLE_SERVICES_JSON; push would ship disabled'
      )
    }
    return expo
  }
  if (!hasIos || !hasAndroid) {
    const missing = hasIos ? ANDROID_FIREBASE_CONFIG : IOS_FIREBASE_CONFIG
    throw new Error(`Push notifications need both Firebase config files; missing ${missing}`)
  }
  return {
    ...expo,
    ios: {
      ...expo.ios,
      appleTeamId: APPLE_TEAM_ID,
      googleServicesFile: IOS_FIREBASE_CONFIG,
      entitlements: { ...expo.ios.entitlements, 'aps-environment': 'development' }
    },
    android: { ...expo.android, googleServicesFile: ANDROID_FIREBASE_CONFIG },
    plugins: [
      ...expo.plugins,
      '@react-native-firebase/app',
      '@react-native-firebase/messaging',
      '@bacons/apple-targets',
      './plugins/withEarlyExtensionEmbed.cjs'
    ]
  }
}

module.exports = ({ config }) => ({
  ...config,
  ...withPushNotifications(clone(appJson.expo))
})
