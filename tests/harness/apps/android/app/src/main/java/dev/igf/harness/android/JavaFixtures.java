package dev.igf.harness.android;

public final class JavaFixtures {
    public static String staticEcho(String input) {
        return "java:" + input;
    }

    public String instanceEcho(String input) {
        return "instance:" + input;
    }

    public void throwAndCatch() {
        try {
            throw new IllegalStateException("igf harness exception");
        } catch (IllegalStateException ignored) {
            // Intentionally swallowed; the hook surface is the class/method traffic.
        }
    }
}
