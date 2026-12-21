#import "HarnessNative.h"
#import <CommonCrypto/CommonDigest.h>

int igf_harness_add(int a, int b) {
  return a + b;
}

NSString *igf_harness_sha256(NSString *input) {
  NSData *data = [input dataUsingEncoding:NSUTF8StringEncoding];
  unsigned char digest[CC_SHA256_DIGEST_LENGTH];
  CC_SHA256(data.bytes, (CC_LONG)data.length, digest);
  NSMutableString *out = [NSMutableString stringWithCapacity:CC_SHA256_DIGEST_LENGTH * 2];
  for (int i = 0; i < CC_SHA256_DIGEST_LENGTH; i++) {
    [out appendFormat:@"%02x", digest[i]];
  }
  return out;
}
