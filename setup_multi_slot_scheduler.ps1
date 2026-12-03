$WorkDir = "c:\Users\HP\Documents\antigravity\optimistic-brahmagupta"
$NodeExe = (Get-Command node).Source

# Disable legacy single-slot task so it doesn't conflict
if (Get-ScheduledTask -TaskName "AutoPostDaily60Days" -ErrorAction SilentlyContinue) {
    Disable-ScheduledTask -TaskName "AutoPostDaily60Days" | Out-Null
}

$Jobs = @(
    @{ Name = "TauhidAds_GoogleAds_Prep";     Action = "prep";    Slot = "google_ads";   Time = "13:30" }, # 1:30 PM BST (before 2 PM)
    @{ Name = "TauhidAds_GoogleAds_Publish";  Action = "publish"; Slot = "google_ads";   Time = "15:00" }, # 3:00 PM BST
    @{ Name = "TauhidAds_FacebookAds_Prep";   Action = "prep";    Slot = "facebook_ads"; Time = "17:30" }, # 5:30 PM BST (before 6 PM)
    @{ Name = "TauhidAds_FacebookAds_Publish";Action = "publish"; Slot = "facebook_ads"; Time = "19:00" }, # 7:00 PM BST
    @{ Name = "TauhidAds_ServerSide_Prep";    Action = "prep";    Slot = "server_side";  Time = "00:00" }, # 12:00 AM BST
    @{ Name = "TauhidAds_ServerSide_Publish"; Action = "publish"; Slot = "server_side";  Time = "01:00" }  # 1:00 AM BST
)

$Settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable

foreach ($job in $Jobs) {
    $Cmd = "/c cd /d `"$WorkDir`" && `"$NodeExe`" slot_automation.js $($job.Action) $($job.Slot) >> `"$WorkDir\scheduler.log`" 2>&1"
    $TaskAction = New-ScheduledTaskAction -Execute "cmd.exe" -Argument $Cmd -WorkingDirectory $WorkDir
    $Trigger = New-ScheduledTaskTrigger -Daily -At $job.Time
    Register-ScheduledTask -TaskName $job.Name -Action $TaskAction -Trigger $Trigger -Settings $Settings -Force | Out-Null
    Write-Host "Registered $($job.Name) at $($job.Time) BST ($($job.Action) $($job.Slot))"
}
