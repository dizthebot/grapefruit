#import "HarnessObjC.h"

@implementation HarnessObjC

+ (NSString *)fixtureEcho:(NSString *)input {
  return [NSString stringWithFormat:@"objc:%@", input];
}

- (NSString *)instanceEcho:(NSString *)input {
  return [NSString stringWithFormat:@"instance:%@", input];
}

@end
