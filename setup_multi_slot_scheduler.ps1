$WorkDir = "c:\Users\HP\Documents\antigravity\optimistic-brahmagupta"
$VbsPath = "$WorkDir\run_hidden.vbs"

# Disable legacy single-slot task so it doesn't conflict
if (Get-ScheduledTask -TaskName "AutoPostDaily60Days" -ErrorAction SilentlyContinue) {
    Disable-ScheduledTask -TaskName "AutoPostDaily60Days" | Out-Null
}

$Jobs = @(
    @{ Name = "TauhidAds_GoogleAds_Prep";     Action = "prep";    Slot = "google_ads";   Time = "14:05" }, # 2:05 PM BST (35m after Cloud 1:30 PM)
    @{ Name = "TauhidAds_GoogleAds_Publish";  Action = "publish"; Slot = "google_ads";   Time = "15:35" }, # 3:35 PM BST (35m after Cloud 3:00 PM)
    @{ Name = "TauhidAds_FacebookAds_Prep";   Action = "prep";    Slot = "facebook_ads"; Time = "18:05" }, # 6:05 PM BST (35m after Cloud 5:30 PM)
    @{ Name = "TauhidAds_FacebookAds_Publish";Action = "publish"; Slot = "facebook_ads"; Time = "19:35" }, # 7:35 PM BST (35m after Cloud 7:00 PM)
    @{ Name = "TauhidAds_ServerSide_Prep";    Action = "prep";    Slot = "server_side";  Time = "00:35" }, # 12:35 AM BST (35m after Cloud 12:00 AM)
    @{ Name = "TauhidAds_ServerSide_Publish"; Action = "publish"; Slot = "server_side";  Time = "01:35" }  # 1:35 AM BST (35m after Cloud 1:00 AM)
)

$Settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -WakeToRun

foreach ($job in $Jobs) {
    $Args = "//B //Nologo `"$VbsPath`" $($job.Action) $($job.Slot)"
    $TaskAction = New-ScheduledTaskAction -Execute "wscript.exe" -Argument $Args -WorkingDirectory $WorkDir
    $Trigger = New-ScheduledTaskTrigger -Daily -At $job.Time
    Register-ScheduledTask -TaskName $job.Name -Action $TaskAction -Trigger $Trigger -Settings $Settings -Force | Out-Null
    Write-Host "Registered hidden task $($job.Name) at $($job.Time) BST ($($job.Action) $($job.Slot))"
}
