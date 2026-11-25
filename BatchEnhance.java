import java.io.*;
import java.net.URI;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.time.Duration;
import java.util.*;
import java.util.stream.*;

/** Enhances every video in a folder through the Clarity Studio server. Run: java BatchEnhance.java <in> <out> [server] [res] [bright] [contrast] [sat] [sharp] */
public class BatchEnhance {
    public static void main(String[] a) throws Exception {
        if (a.length < 2) {
            System.out.println("Usage: java BatchEnhance.java <inputDir> <outputDir> [serverUrl] [res] [bright] [contrast] [sat] [sharp]");
            return;
        }
        Path in = Path.of(a[0]), out = Path.of(a[1]);
        String server = a.length > 2 ? a[2] : "http://localhost:5000";
        String[] names = {"res", "bright", "contrast", "sat", "sharp"};
        String[] defs = {"1080", "100", "105", "110", "0.5"};
        Files.createDirectories(out);
        HttpClient http = HttpClient.newHttpClient();

        List<Path> videos;
        try (Stream<Path> s = Files.list(in)) {
            videos = s.filter(p -> p.toString().toLowerCase().matches(".*\\.(mp4|mov|webm|mkv|avi)$")).sorted().collect(Collectors.toList());
        }
        System.out.println("Found " + videos.size() + " video(s)");

        for (Path f : videos) {
            String boundary = "----clarity" + System.nanoTime();
            StringBuilder head = new StringBuilder();
            for (int i = 0; i < names.length; i++) {
                String val = a.length > 3 + i ? a[3 + i] : defs[i];
                head.append("--").append(boundary).append("\r\nContent-Disposition: form-data; name=\"").append(names[i]).append("\"\r\n\r\n").append(val).append("\r\n");
            }
            head.append("--").append(boundary).append("\r\nContent-Disposition: form-data; name=\"video\"; filename=\"")
                .append(f.getFileName()).append("\"\r\nContent-Type: application/octet-stream\r\n\r\n");
            byte[] h = head.toString().getBytes(StandardCharsets.UTF_8);
            byte[] t = ("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8);
            long total = h.length + Files.size(f) + t.length;

            var body = HttpRequest.BodyPublishers.fromPublisher(HttpRequest.BodyPublishers.ofInputStream(() -> {
                try {
                    return new SequenceInputStream(Collections.enumeration(
                        List.of(new ByteArrayInputStream(h), Files.newInputStream(f), new ByteArrayInputStream(t))));
                } catch (IOException e) { throw new UncheckedIOException(e); }
            }), total);

            String base = f.getFileName().toString().replaceAll("\\.[^.]+$", "");
            Path target = out.resolve(base + "-enhanced.mp4");
            var req = HttpRequest.newBuilder(URI.create(server + "/api/enhance"))
                .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                .timeout(Duration.ofHours(2)).POST(body).build();

            System.out.print("Enhancing " + f.getFileName() + " ... ");
            var resp = http.send(req, HttpResponse.BodyHandlers.ofFile(target));
            if (resp.statusCode() == 200) System.out.println("saved to " + target);
            else { System.out.println("failed (HTTP " + resp.statusCode() + ")"); Files.deleteIfExists(target); }
        }
    }
}
