package expo.modules.transferservice

import android.util.Base64
import java.security.GeneralSecurityException
import java.security.NoSuchAlgorithmException
import javax.crypto.Cipher
import javax.crypto.spec.IvParameterSpec
import javax.crypto.spec.SecretKeySpec

object InviteCipher {
  private const val NONCE_BYTES = 12
  private const val TAG_BYTES = 16
  private val TRANSFORMATIONS = listOf("ChaCha20/Poly1305/NoPadding", "ChaCha20-Poly1305")

  fun open(keyHex: String, sealedBase64: String): String? {
    val key = hexToBytes(keyHex) ?: return null
    val sealed = try {
      Base64.decode(sealedBase64, Base64.DEFAULT)
    } catch (e: IllegalArgumentException) {
      return null
    }
    if (sealed.size <= NONCE_BYTES + TAG_BYTES) return null
    val cipher = cipher() ?: return null
    return try {
      cipher.init(
        Cipher.DECRYPT_MODE,
        SecretKeySpec(key, "ChaCha20"),
        IvParameterSpec(sealed, 0, NONCE_BYTES)
      )
      String(cipher.doFinal(sealed, NONCE_BYTES, sealed.size - NONCE_BYTES), Charsets.UTF_8)
    } catch (e: GeneralSecurityException) {
      null
    }
  }

  private fun cipher(): Cipher? {
    for (transformation in TRANSFORMATIONS) {
      try {
        return Cipher.getInstance(transformation)
      } catch (e: NoSuchAlgorithmException) {
        continue
      } catch (e: GeneralSecurityException) {
        continue
      }
    }
    return null
  }

  private fun hexToBytes(hex: String): ByteArray? {
    if (hex.length % 2 != 0) return null
    return try {
      ByteArray(hex.length / 2) { index -> hex.substring(index * 2, index * 2 + 2).toInt(16).toByte() }
    } catch (e: NumberFormatException) {
      null
    }
  }
}
