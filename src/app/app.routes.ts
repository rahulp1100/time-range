import { Routes } from '@angular/router';
import { TimeSchedulerComponent } from './time-scheduler/time-scheduler.component';

export const routes: Routes = [
    { path: 'home', component: TimeSchedulerComponent },
    { path: '', redirectTo: 'home', pathMatch: 'full' },
];