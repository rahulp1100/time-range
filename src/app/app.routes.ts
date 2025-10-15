import { Routes } from '@angular/router';
import { TimeSchedulerComponent } from './time-scheduler/time-scheduler.component';
import { AppParentComponent } from './app-parent/app-parent.component';

export const routes: Routes = [
    { path: 'home', component: AppParentComponent },
    { path: 'scheduler', component: TimeSchedulerComponent },
    { path: '', redirectTo: 'home', pathMatch: 'full' },
];