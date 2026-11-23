$triggerDaily = New-ScheduledTaskTrigger -Daily -At 3:00PM
$triggerLogon = New-ScheduledTaskTrigger -AtLogOn
Set-ScheduledTask -TaskName "AutoPostDaily60Days" -Trigger @($triggerDaily, $triggerLogon)
Write-Output "Task triggers updated to 3:00 PM successfully!"
