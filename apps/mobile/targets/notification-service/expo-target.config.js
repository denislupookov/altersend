/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: 'notification-service',
  name: 'NotificationService',
  bundleIdentifier: '.notification-service',
  deploymentTarget: '16.4',
  entitlements: {
    'com.apple.security.application-groups': ['group.com.altersend.mobile']
  }
}
