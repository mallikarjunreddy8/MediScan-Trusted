package com.mediscan.screening;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.Settings;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

final class UpdateChecker {
    private final Activity activity;
    private long downloadId = -1;
    private File downloadedApk;
    private String expectedSha256 = "";

    UpdateChecker(Activity activity) {
        this.activity = activity;
    }

    void check(boolean userRequested) {
        String manifestUrl = BuildConfig.UPDATE_MANIFEST_URL.trim();
        if (manifestUrl.isEmpty()) {
            if (userRequested) Toast.makeText(activity, "Update source is not configured", Toast.LENGTH_SHORT).show();
            return;
        }
        new Thread(() -> {
            try {
                JSONObject update = new JSONObject(readUrl(manifestUrl));
                int versionCode = update.optInt("versionCode", 0);
                String versionName = update.optString("versionName", "new version");
                String apkUrl = update.optString("apkUrl", "");
                String notes = update.optString("notes", "Bug fixes and improvements.");
                String sha256 = update.optString("sha256", "");
                if (versionCode > BuildConfig.VERSION_CODE && apkUrl.startsWith("https://")) {
                    activity.runOnUiThread(() -> showUpdate(versionName, notes, apkUrl, sha256));
                } else if (userRequested) {
                    activity.runOnUiThread(() -> Toast.makeText(activity, "MediScan is up to date", Toast.LENGTH_SHORT).show());
                }
            } catch (Exception error) {
                if (userRequested) activity.runOnUiThread(this::showUpdateUnavailable);
            }
        }).start();
    }

    private void showUpdateUnavailable() {
        new AlertDialog.Builder(activity)
            .setTitle("Update server unavailable")
            .setMessage("MediScan could not access the GitHub update file. The repository or release may be private, or the release files have not been published yet.\n\nYou can open GitHub Releases in your signed-in browser to check manually.")
            .setNegativeButton("Close", null)
            .setPositiveButton("Open GitHub", (dialog, which) -> {
                Intent browser = new Intent(Intent.ACTION_VIEW,
                    Uri.parse("https://github.com/mallikarjunreddy8/MediScan-Trusted/releases"));
                activity.startActivity(browser);
            })
            .show();
    }

    private void showUpdate(String version, String notes, String apkUrl, String sha256) {
        new AlertDialog.Builder(activity)
            .setTitle("MediScan " + version + " is available")
            .setMessage(notes + "\n\nThe APK will be downloaded and verified before Android asks you to install it.")
            .setNegativeButton("Later", null)
            .setPositiveButton("Update", (dialog, which) -> download(apkUrl, version, sha256))
            .show();
    }

    private void download(String apkUrl, String version, String sha256) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !activity.getPackageManager().canRequestPackageInstalls()) {
            new AlertDialog.Builder(activity)
                .setTitle("Allow MediScan updates")
                .setMessage("Android must allow this app to install its verified update. Enable ‘Allow from this source’, return to MediScan, and tap Update again.")
                .setNegativeButton("Cancel", null)
                .setPositiveButton("Open setting", (dialog, which) -> {
                    Intent intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + activity.getPackageName()));
                    activity.startActivity(intent);
                }).show();
            return;
        }
        try {
            String filename = "MediScan-" + version.replaceAll("[^A-Za-z0-9._-]", "_") + ".apk";
            downloadedApk = new File(activity.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), filename);
            expectedSha256 = sha256 == null ? "" : sha256.trim().toLowerCase();
            DownloadManager.Request request = new DownloadManager.Request(Uri.parse(apkUrl))
                .setTitle("MediScan update")
                .setDescription("Downloading " + version)
                .setMimeType("application/vnd.android.package-archive")
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                .setDestinationUri(Uri.fromFile(downloadedApk));
            DownloadManager manager = (DownloadManager) activity.getSystemService(Context.DOWNLOAD_SERVICE);
            downloadId = manager.enqueue(request);
            IntentFilter filter = new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE);
            if (Build.VERSION.SDK_INT >= 33) activity.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED);
            else activity.registerReceiver(receiver, filter);
            Toast.makeText(activity, "Downloading MediScan update", Toast.LENGTH_SHORT).show();
        } catch (Exception error) {
            Toast.makeText(activity, "Could not start the update download", Toast.LENGTH_LONG).show();
        }
    }

    private final BroadcastReceiver receiver = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            if (intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1) != downloadId) return;
            try { activity.unregisterReceiver(this); } catch (Exception ignored) {}
            new Thread(() -> verifyAndInstall()).start();
        }
    };

    private void verifyAndInstall() {
        try {
            if (downloadedApk == null || !downloadedApk.isFile()) throw new Exception("missing download");
            if (!expectedSha256.isEmpty() && !expectedSha256.equals(sha256(downloadedApk))) {
                downloadedApk.delete();
                throw new Exception("checksum mismatch");
            }
            activity.runOnUiThread(() -> {
                Uri uri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".files", downloadedApk);
                Intent install = new Intent(Intent.ACTION_VIEW)
                    .setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                activity.startActivity(install);
            });
        } catch (Exception error) {
            activity.runOnUiThread(() -> Toast.makeText(activity, "Update verification failed", Toast.LENGTH_LONG).show());
        }
    }

    private static String readUrl(String address) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
        connection.setConnectTimeout(8000);
        connection.setReadTimeout(8000);
        connection.setRequestProperty("Accept", "application/json");
        connection.setRequestProperty("User-Agent", "MediScan-Android/" + BuildConfig.VERSION_NAME);
        try (BufferedInputStream input = new BufferedInputStream(connection.getInputStream());
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[4096];
            for (int read; (read = input.read(buffer)) != -1;) output.write(buffer, 0, read);
            return output.toString("UTF-8");
        } finally {
            connection.disconnect();
        }
    }

    private static String sha256(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (FileInputStream input = new FileInputStream(file)) {
            byte[] buffer = new byte[8192];
            for (int read; (read = input.read(buffer)) != -1;) digest.update(buffer, 0, read);
        }
        StringBuilder hex = new StringBuilder();
        for (byte value : digest.digest()) hex.append(String.format("%02x", value));
        return hex.toString();
    }
}
